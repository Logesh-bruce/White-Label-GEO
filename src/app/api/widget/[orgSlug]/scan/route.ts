import crypto from "node:crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  audits,
  members,
  organizations,
  teaserRateLimits,
  users,
  widgetLeads,
} from "@/db/schema";
import { getClientIp, logSecurityEvent } from "@/lib/api-auth";
import { sendNewWidgetLeadEmail } from "@/lib/email";
import { runGeoAudit } from "@/lib/geo-auditor";
import {
  normalizeHttpUrlInput,
  SsrfError,
  validateTargetUrl,
} from "@/lib/ssrf";

const widgetScanSchema = z.object({
  url: z.string().trim().min(1, "URL is required"),
  prospectEmail: z.string().trim().email("Valid prospect email is required"),
  prospectName: z.string().trim().max(120).optional(),
});

const WIDGET_MAX_REQUESTS = 10;
const WIDGET_WINDOW_MS = 60 * 60 * 1000;
const memoryWidgetLimits = new Map<
  string,
  { windowStart: number; count: number }
>();

function enforceMemoryWidgetRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = memoryWidgetLimits.get(key);
  if (!entry || now - entry.windowStart >= WIDGET_WINDOW_MS) {
    memoryWidgetLimits.set(key, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= WIDGET_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function hashWidgetIp(ip: string): string {
  const salt = process.env.BETTER_AUTH_SECRET || "widget-rate-limit-salt";
  const digest = crypto
    .createHash("sha256")
    .update(`${salt}:${ip}`)
    .digest("hex");
  return `widget:${digest}`;
}

async function enforceWidgetRateLimit(ipHash: string): Promise<boolean> {
  if (!process.env.DATABASE_URL) {
    return enforceMemoryWidgetRateLimit(ipHash);
  }

  const now = new Date();
  const windowCutoff = new Date(now.getTime() - WIDGET_WINDOW_MS);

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

  if (existing.requestCount >= WIDGET_MAX_REQUESTS) {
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
        lt(teaserRateLimits.requestCount, WIDGET_MAX_REQUESTS)
      )
    )
    .returning({ id: teaserRateLimits.id });

  return updated.length > 0;
}

function generatePublicSlug(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
}

function getAppBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.BETTER_AUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ orgSlug: string }> }
) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = widgetScanSchema.safeParse(body);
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

    const { orgSlug } = await params;
    if (!orgSlug || orgSlug.length > 100) {
      return Response.json(
        { error: "Invalid organization slug" },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(request);
    const ipHash = hashWidgetIp(clientIp);
    const allowed = await enforceWidgetRateLimit(ipHash);
    if (!allowed) {
      return Response.json(
        {
          error:
            "Widget rate limit exceeded (max 10 scans per hour). Please try again later.",
        },
        { status: 429 }
      );
    }

    if (!process.env.DATABASE_URL) {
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

      return Response.json(
        {
          audit: {
            id: auditId,
            publicSlug,
            domain: auditResult.domain,
            overallScore: auditResult.overallScore,
            categoryScores: auditResult.categoryScores,
            crawlerStatus: auditResult.crawlerStatus,
            findings: auditResult.findings.slice(0, 3),
          },
          reportUrl: null,
          persisted: false,
        },
        { status: 200 }
      );
    }

    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.slug, orgSlug))
      .limit(1);

    if (!org) {
      return Response.json(
        { error: "Organization not found" },
        { status: 404 }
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
    const leadId = crypto.randomUUID();
    const reportUrl = `/report/${publicSlug}`;

    await db.batch([
      db.insert(audits).values({
        id: auditId,
        orgId: org.id,
        publicSlug,
        targetUrl: auditResult.targetUrl,
        domain: auditResult.domain,
        overallScore: auditResult.overallScore,
        pagesScanned: auditResult.pagesScanned,
        categoryScoresJson: auditResult.categoryScores,
        crawlerStatusJson: auditResult.crawlerStatus,
        findingsJson: auditResult.findings,
        autofixJson: auditResult.autofix,
      }),
      db.insert(widgetLeads).values({
        id: leadId,
        orgId: org.id,
        prospectEmail: parsed.data.prospectEmail,
        prospectName: parsed.data.prospectName || null,
        targetUrl: auditResult.targetUrl,
        auditId,
        overallScore: auditResult.overallScore,
        status: "new",
      }),
    ]);

    await logSecurityEvent({
      orgId: org.id,
      userId: null,
      eventType: "WIDGET_LEAD_CAPTURED",
      ipAddress: clientIp,
      metadata: {
        leadId,
        auditId,
        domain: auditResult.domain,
        overallScore: auditResult.overallScore,
        prospectEmail: parsed.data.prospectEmail,
      },
    });

    try {
      const [owner] = await db
        .select({ email: users.email })
        .from(members)
        .innerJoin(users, eq(members.userId, users.id))
        .where(
          and(eq(members.organizationId, org.id), eq(members.role, "owner"))
        )
        .limit(1);

      if (owner?.email) {
        await sendNewWidgetLeadEmail({
          to: owner.email,
          prospectEmail: parsed.data.prospectEmail,
          prospectName: parsed.data.prospectName || null,
          targetUrl: auditResult.targetUrl,
          overallScore: auditResult.overallScore,
          reportUrl: `${getAppBaseUrl()}${reportUrl}`,
          brandName: org.brandName || org.name,
        });
      }
    } catch (err) {
      console.error("[widget-scan] Failed to send new widget lead email:", err);
    }

    return Response.json(
      {
        audit: {
          id: auditId,
          publicSlug,
          domain: auditResult.domain,
          overallScore: auditResult.overallScore,
          categoryScores: auditResult.categoryScores,
          crawlerStatus: auditResult.crawlerStatus,
          findings: auditResult.findings.slice(0, 3),
        },
        leadId,
        reportUrl,
        persisted: true,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[api/widget/[orgSlug]/scan] Unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
