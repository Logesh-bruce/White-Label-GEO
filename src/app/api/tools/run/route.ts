import { and, eq, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { teaserRateLimits } from "@/db/schema";
import { getClientIp } from "@/lib/api-auth";
import { runGeoAudit } from "@/lib/geo-auditor";
import { analyzeTextCitability, extractJsonLdFromUrl } from "@/lib/geo-tools";
import {
  normalizeHttpUrlInput,
  SsrfError,
  validateTargetUrl,
} from "@/lib/ssrf";

const TOOLS_MAX_REQUESTS = 15;
const TOOLS_WINDOW_MS = 60 * 60 * 1000;

const memoryToolsLimits = new Map<
  string,
  { windowStart: number; count: number }
>();

const toolsRequestSchema = z.discriminatedUnion("tool", [
  z.object({
    tool: z.literal("llms-txt"),
    url: z.string().trim().min(1, "URL is required"),
  }),
  z.object({
    tool: z.literal("ai-bot-checker"),
    url: z.string().trim().min(1, "URL is required"),
  }),
  z.object({
    tool: z.literal("schema-checker"),
    url: z.string().trim().min(1, "URL is required"),
  }),
  z.object({
    tool: z.literal("citability-url"),
    url: z.string().trim().min(1, "URL is required"),
  }),
  z.object({
    tool: z.literal("citability-text"),
    text: z
      .string()
      .trim()
      .min(20, "Please paste at least 20 characters of text to analyze"),
  }),
]);

async function hashClientIp(ip: string): Promise<string> {
  const salt = process.env.BETTER_AUTH_SECRET || "tools-rate-limit-salt";
  const payload = new TextEncoder().encode(`${salt}:tools:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", payload);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function enforceMemoryToolsRateLimit(ipHash: string): boolean {
  const now = Date.now();
  const entry = memoryToolsLimits.get(ipHash);
  if (!entry || now - entry.windowStart >= TOOLS_WINDOW_MS) {
    memoryToolsLimits.set(ipHash, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= TOOLS_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

async function enforceToolsRateLimit(ipHash: string): Promise<boolean> {
  if (!process.env.DATABASE_URL) {
    return enforceMemoryToolsRateLimit(ipHash);
  }

  try {
    const now = new Date();
    const windowCutoff = new Date(now.getTime() - TOOLS_WINDOW_MS);

    const [existing] = await db
      .select()
      .from(teaserRateLimits)
      .where(eq(teaserRateLimits.ipHash, ipHash))
      .limit(1);

    if (!existing) {
      await db
        .insert(teaserRateLimits)
        .values({
          id: crypto.randomUUID(),
          ipHash,
          windowStart: now,
          requestCount: 1,
          updatedAt: now,
        })
        .onConflictDoNothing({ target: teaserRateLimits.ipHash });
      return true;
    }

    if (existing.windowStart <= windowCutoff) {
      await db
        .update(teaserRateLimits)
        .set({
          windowStart: now,
          requestCount: 1,
          updatedAt: now,
        })
        .where(eq(teaserRateLimits.ipHash, ipHash));
      return true;
    }

    if (existing.requestCount >= TOOLS_MAX_REQUESTS) {
      return false;
    }

    const updated = await db
      .update(teaserRateLimits)
      .set({
        requestCount: sql`${teaserRateLimits.requestCount} + 1`,
        updatedAt: now,
      })
      .where(
        and(
          eq(teaserRateLimits.ipHash, ipHash),
          lt(teaserRateLimits.requestCount, TOOLS_MAX_REQUESTS)
        )
      )
      .returning({ id: teaserRateLimits.id });

    return updated.length > 0;
  } catch {
    // Graceful fallback to in-memory rate limiting if DB is unavailable.
    return enforceMemoryToolsRateLimit(ipHash);
  }
}

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = toolsRequestSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid request payload",
        },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(request);
    const ipHash = await hashClientIp(clientIp);
    const allowed = await enforceToolsRateLimit(ipHash);
    if (!allowed) {
      return Response.json(
        {
          error:
            "Rate limit exceeded. Free GEO tools allow up to 15 runs per hour.",
        },
        { status: 429 }
      );
    }

    const payload = parsed.data;

    if (payload.tool === "citability-text") {
      const analysis = analyzeTextCitability(payload.text);
      return Response.json({
        tool: payload.tool,
        ...analysis,
      });
    }

    let validatedUrl: URL;
    try {
      validatedUrl = await validateTargetUrl(
        normalizeHttpUrlInput(payload.url)
      );
    } catch (err) {
      if (err instanceof SsrfError) {
        return Response.json(
          { error: err.message, code: err.code },
          { status: 400 }
        );
      }
      return Response.json({ error: "Invalid target URL" }, { status: 400 });
    }

    const targetUrlString = validatedUrl.toString();

    try {
      switch (payload.tool) {
        case "llms-txt": {
          const audit = await runGeoAudit(targetUrlString);
          return Response.json({
            tool: payload.tool,
            domain: audit.domain,
            targetUrl: audit.targetUrl,
            llmsTxt:
              audit.autofix.find((a) => a.type === "llms_txt")?.content ?? "",
            hasExistingLlmsTxt: !audit.findings.some(
              (f) => f.id === "llms-txt-missing"
            ),
          });
        }

        case "ai-bot-checker": {
          const audit = await runGeoAudit(targetUrlString);
          return Response.json({
            tool: payload.tool,
            domain: audit.domain,
            targetUrl: audit.targetUrl,
            score: audit.categoryScores.aiCrawlerAccess,
            crawlerStatus: audit.crawlerStatus,
            robotsFix:
              audit.autofix.find((a) => a.type === "robots_txt")?.content ?? "",
            findings: audit.findings.filter(
              (f) => f.category === "aiCrawlerAccess"
            ),
          });
        }

        case "schema-checker": {
          const [extracted, audit] = await Promise.all([
            extractJsonLdFromUrl(targetUrlString),
            runGeoAudit(targetUrlString),
          ]);
          return Response.json({
            tool: payload.tool,
            domain: audit.domain,
            targetUrl: audit.targetUrl,
            score: audit.categoryScores.entitySchemaMarkup,
            ...extracted,
            jsonLdFix:
              audit.autofix.find((a) => a.type === "json_ld")?.content ?? "",
            findings: audit.findings.filter(
              (f) => f.category === "entitySchemaMarkup"
            ),
          });
        }

        case "citability-url": {
          const audit = await runGeoAudit(targetUrlString);
          return Response.json({
            tool: payload.tool,
            domain: audit.domain,
            targetUrl: audit.targetUrl,
            score: audit.categoryScores.citabilityAnswerDensity,
            pagesScanned: audit.pagesScanned,
            findings: audit.findings.filter(
              (f) => f.category === "citabilityAnswerDensity"
            ),
          });
        }
      }
    } catch (err) {
      if (err instanceof SsrfError) {
        return Response.json(
          { error: err.message, code: err.code },
          { status: 400 }
        );
      }
      return Response.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Failed to analyze target website",
        },
        { status: 502 }
      );
    }
  } catch (err) {
    console.error("[api/tools/run] Unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
