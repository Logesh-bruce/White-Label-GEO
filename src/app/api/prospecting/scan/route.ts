import { z } from "zod";
import { db } from "@/db";
import { audits, type AuditFinding, type CrawlerStatusEntry } from "@/db/schema";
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

const scanRequestSchema = z
  .object({
    domain: z.string().trim().min(1).optional(),
    url: z.string().trim().min(1).optional(),
  })
  .refine((data) => Boolean(data.domain || data.url), {
    message: "A domain or URL is required",
  });

function generatePublicSlug(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
}

function computeTopGap(
  crawlerStatus: CrawlerStatusEntry[],
  findings: AuditFinding[]
): string {
  const blocked = crawlerStatus.find((entry) => !entry.allowed);
  if (blocked) {
    return `${blocked.crawler} blocked`;
  }

  const critical = findings.find((f) => f.severity === "critical");
  if (critical?.title) {
    return critical.title;
  }

  const warning = findings.find((f) => f.severity === "warning");
  if (warning?.title) {
    return warning.title;
  }

  return "Minor citation optimizations";
}

export async function POST(request: Request) {
  try {
    const orgSession = await requireOrgSession(request);
    if (!orgSession.ok) {
      return Response.json(
        { error: orgSession.error },
        { status: orgSession.status }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = scanRequestSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid request payload",
        },
        { status: 400 }
      );
    }

    const rawTarget = parsed.data.url ?? parsed.data.domain ?? "";
    const normalizedTarget = normalizeHttpUrlInput(rawTarget);

    let validatedUrl: URL;
    try {
      validatedUrl = await validateTargetUrl(normalizedTarget);
    } catch (err) {
      if (err instanceof SsrfError) {
        return Response.json(
          { error: err.message, code: err.code },
          { status: 400 }
        );
      }
      return Response.json({ error: "Invalid target URL" }, { status: 400 });
    }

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
    const slug = generatePublicSlug();

    await db.insert(audits).values({
      id: auditId,
      orgId: orgSession.org.id,
      publicSlug: slug,
      targetUrl: auditResult.targetUrl,
      domain: auditResult.domain,
      overallScore: auditResult.overallScore,
      pagesScanned: auditResult.pagesScanned,
      categoryScoresJson: auditResult.categoryScores,
      crawlerStatusJson: auditResult.crawlerStatus,
      findingsJson: auditResult.findings,
      autofixJson: auditResult.autofix,
    });

    const clientIp = getClientIp(request);
    await logSecurityEvent({
      orgId: orgSession.org.id,
      userId: orgSession.user.id,
      eventType: "AUDIT_CREATED",
      ipAddress: clientIp,
      metadata: {
        auditId,
        domain: auditResult.domain,
        overallScore: auditResult.overallScore,
        source: "prospecting_scan",
      },
    });

    const topGap = computeTopGap(
      auditResult.crawlerStatus,
      auditResult.findings
    );

    return Response.json(
      {
        auditId,
        slug,
        domain: auditResult.domain,
        overallScore: auditResult.overallScore,
        topGap,
        reportUrl: `/report/${slug}`,
        quota,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[api/prospecting/scan] Unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
