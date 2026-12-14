import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { audits } from "@/db/schema";
import { requireOrgSession } from "@/lib/api-auth";
import { getPlanLimits, getUsageQuota } from "@/lib/quotas";

export async function GET(request: Request) {
  try {
    const orgSession = await requireOrgSession(request);
    if (!orgSession.ok) {
      return Response.json(
        { error: orgSession.error },
        { status: orgSession.status }
      );
    }

    const [orgAudits, quota] = await Promise.all([
      db
        .select()
        .from(audits)
        .where(eq(audits.orgId, orgSession.org.id))
        .orderBy(desc(audits.createdAt))
        .limit(50),
      getUsageQuota(orgSession.org.id),
    ]);

    const limits = getPlanLimits(orgSession.org.planTier);

    return Response.json(
      {
        audits: orgAudits,
        org: orgSession.org,
        quota,
        limits,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[api/audits] Unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
