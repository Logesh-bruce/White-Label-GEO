import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  audits,
  type AuditDiffSummary,
  type AuditFinding,
  type CrawlerStatusEntry,
} from "@/db/schema";
import {
  getClientIp,
  logSecurityEvent,
  requireOrgSession,
} from "@/lib/api-auth";
import { runGeoAudit } from "@/lib/geo-auditor";
import { consumeQuota, refundQuota } from "@/lib/quotas";
import { SsrfError } from "@/lib/ssrf";

function generatePublicSlug(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
}

function getMissingSchemaItems(findings: AuditFinding[]): Set<string> {
  if (findings.some((f) => f.id === "jsonld-missing")) {
    return new Set(["Organization", "FAQPage", "sameAs links"]);
  }

  const incomplete = findings.find((f) => f.id === "jsonld-incomplete");
  if (incomplete) {
    const marker = "missing ";
    const idx = incomplete.title.toLowerCase().indexOf(marker);
    if (idx !== -1) {
      const list = incomplete.title
        .slice(idx + marker.length)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      return new Set(list);
    }
  }

  return new Set();
}

function computeAuditDiffSummary(
  previousScore: number,
  previousCrawlers: CrawlerStatusEntry[],
  previousFindings: AuditFinding[],
  newScore: number,
  newCrawlers: CrawlerStatusEntry[],
  newFindings: AuditFinding[]
): AuditDiffSummary {
  const prevBlocked = new Set(
    previousCrawlers.filter((c) => !c.allowed).map((c) => c.crawler)
  );
  const fixedBots = newCrawlers
    .filter((c) => c.allowed && prevBlocked.has(c.crawler))
    .map((c) => c.crawler);

  const prevMissingSchemas = getMissingSchemaItems(previousFindings);
  const newMissingSchemas = getMissingSchemaItems(newFindings);
  const fixedSchemas = Array.from(prevMissingSchemas).filter(
    (item) => !newMissingSchemas.has(item)
  );

  const hadLlmsMissing = previousFindings.some(
    (f) => f.id === "llms-txt-missing"
  );
  const hasLlmsPresent = newFindings.some((f) => f.id === "llms-txt-present");
  const llmsTxtFixed = hadLlmsMissing && hasLlmsPresent;

  return {
    previousScore,
    newScore,
    scoreDelta: newScore - previousScore,
    fixedBots,
    fixedSchemas,
    llmsTxtFixed,
    verifiedAt: new Date().toISOString(),
  };
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const orgSession = await requireOrgSession(request);
    if (!orgSession.ok) {
      return Response.json(
        { error: orgSession.error },
        { status: orgSession.status }
      );
    }

    const { id } = await params;
    if (!id || id.length > 128) {
      return Response.json({ error: "Invalid audit ID" }, { status: 400 });
    }

    const [original] = await db
      .select()
      .from(audits)
      .where(and(eq(audits.id, id), eq(audits.orgId, orgSession.org.id)))
      .limit(1);

    if (!original) {
      return Response.json({ error: "Audit not found" }, { status: 404 });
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
      auditResult = await runGeoAudit(original.targetUrl);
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
              : "Failed to re-run audit for verification",
        },
        { status: 502 }
      );
    }

    const diffSummary = computeAuditDiffSummary(
      original.overallScore,
      original.crawlerStatusJson,
      original.findingsJson,
      auditResult.overallScore,
      auditResult.crawlerStatus,
      auditResult.findings
    );

    const newAuditId = crypto.randomUUID();
    const publicSlug = generatePublicSlug();

    const [inserted] = await db
      .insert(audits)
      .values({
        id: newAuditId,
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
        previousAuditId: original.id,
        diffSummaryJson: diffSummary,
      })
      .returning();

    await logSecurityEvent({
      orgId: orgSession.org.id,
      userId: orgSession.user.id,
      eventType: "AUDIT_VERIFIED",
      ipAddress: getClientIp(request),
      metadata: {
        originalAuditId: original.id,
        newAuditId,
        domain: auditResult.domain,
        previousScore: diffSummary.previousScore,
        newScore: diffSummary.newScore,
        scoreDelta: diffSummary.scoreDelta,
      },
    });

    return Response.json({ audit: inserted, diffSummary }, { status: 200 });
  } catch (err) {
    console.error("[api/audits/[id]/verify] Unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
