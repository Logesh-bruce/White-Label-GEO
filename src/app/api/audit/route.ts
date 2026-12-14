import { and, eq, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { audits, teaserRateLimits } from "@/db/schema";
import {
  getClientIp,
  logSecurityEvent,
  requireOrgSession,
} from "@/lib/api-auth";
import { runGeoAudit } from "@/lib/geo-auditor";
import { consumeQuota, refundQuota } from "@/lib/quotas";
import {
  normalizeHttpUrlInput,
  SsrfError,
  validateTargetUrl,
} from "@/lib/ssrf";

const auditRequestSchema = z.object({
  url: z.string().trim().min(1, "URL is required"),
});

const TEASER_MAX_REQUESTS = 5;
const TEASER_WINDOW_MS = 60 * 60 * 1000;
const memoryTeaserLimits = new Map<
  string,
  { windowStart: number; count: number }
>();

function enforceMemoryTeaserRateLimit(ipHash: string): boolean {
  const now = Date.now();
  const entry = memoryTeaserLimits.get(ipHash);
  if (!entry || now - entry.windowStart >= TEASER_WINDOW_MS) {
    memoryTeaserLimits.set(ipHash, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= TEASER_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function generatePublicSlug(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
}

async function hashClientIp(ip: string): Promise<string> {
  const salt = process.env.BETTER_AUTH_SECRET || "teaser-rate-limit-salt";
  const payload = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", payload);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function enforceTeaserRateLimit(ipHash: string): Promise<boolean> {
  if (!process.env.DATABASE_URL) {
    return enforceMemoryTeaserRateLimit(ipHash);
  }

  const now = new Date();
  const windowCutoff = new Date(now.getTime() - TEASER_WINDOW_MS);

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

  if (existing.requestCount >= TEASER_MAX_REQUESTS) {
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
        lt(teaserRateLimits.requestCount, TEASER_MAX_REQUESTS)
      )
    )
    .returning({ id: teaserRateLimits.id });

  return updated.length > 0;
}

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = auditRequestSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid request payload",
        },
        { status: 400 }
      );
    }

    let validatedUrl: URL;
    try {
      validatedUrl = await validateTargetUrl(
        normalizeHttpUrlInput(parsed.data.url)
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

    const clientIp = getClientIp(request);
    const orgSession = await requireOrgSession(request);

    if (!orgSession.ok && orgSession.status === 403) {
      return Response.json({ error: orgSession.error }, { status: 403 });
    }

    if (orgSession.ok) {
      const quota = await consumeQuota(
        orgSession.org.id,
        orgSession.org.planTier,
        "audits"
      );

      if (!quota.allowed) {
        return Response.json(
          { error: "Monthly audit quota exceeded", quota },
          { status: 429 }
        );
      }

      let auditResult;
      try {
        auditResult = await runGeoAudit(validatedUrl.toString());
      } catch (err) {
        await refundQuota(orgSession.org.id, "audits");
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
                : "Failed to audit target website",
          },
          { status: 502 }
        );
      }

      const auditId = crypto.randomUUID();
      const publicSlug = generatePublicSlug();

      const [inserted] = await db
        .insert(audits)
        .values({
          id: auditId,
          orgId: orgSession.org.id,
          publicSlug,
          targetUrl: auditResult.targetUrl,
          domain: auditResult.domain,
          overallScore: auditResult.overallScore,
          pagesScanned: auditResult.pagesScanned,
          categoryScoresJson: auditResult.categoryScores,
          crawlerStatusJson: auditResult.crawlerStatus,
          findingsJson: auditResult.findings,
          autofixJson: auditResult.autofix,
        })
        .returning();

      await logSecurityEvent({
        orgId: orgSession.org.id,
        userId: orgSession.user.id,
        eventType: "AUDIT_CREATED",
        ipAddress: clientIp,
        metadata: {
          auditId,
          domain: auditResult.domain,
          overallScore: auditResult.overallScore,
        },
      });

      return Response.json({ audit: inserted, teaser: false }, { status: 200 });
    }

    // Unauthenticated homepage teaser flow
    const ipHash = await hashClientIp(clientIp);
    const allowed = await enforceTeaserRateLimit(ipHash);
    if (!allowed) {
      return Response.json(
        {
          error:
            "Free teaser rate limit exceeded (max 5 audits per hour). Sign up for a workspace to continue.",
        },
        { status: 429 }
      );
    }

    let auditResult;
    try {
      auditResult = await runGeoAudit(validatedUrl.toString());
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
              : "Failed to audit target website",
        },
        { status: 502 }
      );
    }

    const auditId = crypto.randomUUID();
    const publicSlug = generatePublicSlug();

    if (process.env.DATABASE_URL) {
      await db.insert(audits).values({
        id: auditId,
        orgId: null,
        publicSlug,
        targetUrl: auditResult.targetUrl,
        domain: auditResult.domain,
        overallScore: auditResult.overallScore,
        pagesScanned: auditResult.pagesScanned,
        categoryScoresJson: auditResult.categoryScores,
        crawlerStatusJson: auditResult.crawlerStatus,
        findingsJson: auditResult.findings,
        autofixJson: auditResult.autofix,
      });

      await logSecurityEvent({
        orgId: null,
        userId: null,
        eventType: "TEASER_AUDIT_CREATED",
        ipAddress: clientIp,
        metadata: {
          auditId,
          domain: auditResult.domain,
          overallScore: auditResult.overallScore,
        },
      });
    }

    return Response.json(
      {
        audit: {
          id: auditId,
          publicSlug,
          targetUrl: auditResult.targetUrl,
          domain: auditResult.domain,
          overallScore: auditResult.overallScore,
          pagesScanned: auditResult.pagesScanned,
          categoryScores: auditResult.categoryScores,
          crawlerStatus: auditResult.crawlerStatus,
          findings: auditResult.findings.slice(0, 3),
          teaser: true,
        },
        teaser: true,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[api/audit] Unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
