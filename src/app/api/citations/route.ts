import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { audits } from "@/db/schema";
import {
  getClientIp,
  logSecurityEvent,
  requireOrgSession,
} from "@/lib/api-auth";
import { runLiveCitationCheck } from "@/lib/llm";
import { canRunCitationChecks, consumeQuota, refundQuota } from "@/lib/quotas";

const citationsRequestSchema = z.object({
  auditId: z.string().trim().min(1, "auditId is required"),
  prompts: z.array(z.string().trim().min(3)).max(5).optional(),
  industryHint: z.string().trim().max(120).optional(),
});

export async function POST(request: Request) {
  try {
    const orgSession = await requireOrgSession(request);
    if (!orgSession.ok) {
      return Response.json(
        { error: orgSession.error },
        { status: orgSession.status }
      );
    }

    if (!canRunCitationChecks(orgSession.org.planTier)) {
      return Response.json(
        { error: "Live citation checks require SOLO plan or higher" },
        { status: 403 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = citationsRequestSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid request payload",
        },
        { status: 400 }
      );
    }

    const [audit] = await db
      .select()
      .from(audits)
      .where(
        and(
          eq(audits.id, parsed.data.auditId),
          eq(audits.orgId, orgSession.org.id)
        )
      )
      .limit(1);

    if (!audit) {
      return Response.json({ error: "Audit not found" }, { status: 404 });
    }

    const quota = await consumeQuota(
      orgSession.org.id,
      orgSession.org.planTier,
      "citation_checks"
    );

    if (!quota.allowed) {
      return Response.json(
        { error: "Monthly citation check quota exceeded", quota },
        { status: 429 }
      );
    }

    const citationRes = await runLiveCitationCheck({
      domain: audit.domain,
      brandName: orgSession.org.brandName ?? orgSession.org.name,
      industryHint: parsed.data.industryHint,
      prompts: parsed.data.prompts,
    });

    if (!citationRes.ok) {
      await refundQuota(orgSession.org.id, "citation_checks");
      const status = citationRes.errorCode === "MISSING_API_KEY" ? 503 : 502;
      return Response.json(
        { error: citationRes.message, code: citationRes.errorCode },
        { status }
      );
    }

    await db
      .update(audits)
      .set({ citationResultsJson: citationRes.results })
      .where(and(eq(audits.id, audit.id), eq(audits.orgId, orgSession.org.id)));

    await logSecurityEvent({
      orgId: orgSession.org.id,
      userId: orgSession.user.id,
      eventType: "CITATIONS_CHECKED",
      ipAddress: getClientIp(request),
      metadata: {
        auditId: audit.id,
        promptsCount: citationRes.results.length,
        citedCount: citationRes.results.filter((r) => r.cited).length,
      },
    });

    return Response.json(
      {
        results: citationRes.results,
        competitorSummary: citationRes.competitorSummary,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[api/citations] Unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
