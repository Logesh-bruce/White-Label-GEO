import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { audits } from "@/db/schema";
import {
  getClientIp,
  logSecurityEvent,
  requireOrgSession,
} from "@/lib/api-auth";
import { rewriteAnswerCapsules, type RewriteSectionInput } from "@/lib/llm";
import { consumeQuota, refundQuota } from "@/lib/quotas";

const rewriteSectionSchema = z.object({
  url: z.string().trim().min(1),
  section: z.string().trim().min(1),
  originalText: z.string().trim().min(1),
});

const rewriteRequestSchema = z.object({
  auditId: z.string().trim().min(1, "auditId is required"),
  sections: z.array(rewriteSectionSchema).max(5).optional(),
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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = rewriteRequestSchema.safeParse(body);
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
      "rewrites"
    );

    if (!quota.allowed) {
      return Response.json(
        { error: "Monthly rewrite quota exceeded", quota },
        { status: 429 }
      );
    }

    const fallbackSections: RewriteSectionInput[] = audit.findingsJson
      .filter((f) => f.severity !== "pass")
      .slice(0, 5)
      .map((f) => ({
        url: f.url || audit.targetUrl,
        section: f.title,
        originalText: f.recommendation
          ? `${f.description} ${f.recommendation}`
          : f.description,
      }));

    const sections =
      parsed.data.sections && parsed.data.sections.length > 0
        ? parsed.data.sections
        : fallbackSections;

    const llmRes = await rewriteAnswerCapsules({
      domain: audit.domain,
      sections,
    });

    if (!llmRes.ok) {
      await refundQuota(orgSession.org.id, "rewrites");
      const status = llmRes.errorCode === "MISSING_API_KEY" ? 503 : 502;
      return Response.json(
        { error: llmRes.message, code: llmRes.errorCode },
        { status }
      );
    }

    await db
      .update(audits)
      .set({ rewritesJson: llmRes.rewrites })
      .where(and(eq(audits.id, audit.id), eq(audits.orgId, orgSession.org.id)));

    await logSecurityEvent({
      orgId: orgSession.org.id,
      userId: orgSession.user.id,
      eventType: "REWRITE_GENERATED",
      ipAddress: getClientIp(request),
      metadata: {
        auditId: audit.id,
        sectionsCount: llmRes.rewrites.length,
      },
    });

    return Response.json({ rewrites: llmRes.rewrites }, { status: 200 });
  } catch (err) {
    console.error("[api/rewrite] Unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
