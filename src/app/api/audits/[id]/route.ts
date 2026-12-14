import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { audits, auditViews } from "@/db/schema";
import { requireOrgSession } from "@/lib/api-auth";

export async function GET(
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

    const [audit] = await db
      .select()
      .from(audits)
      .where(and(eq(audits.id, id), eq(audits.orgId, orgSession.org.id)))
      .limit(1);

    if (!audit) {
      return Response.json({ error: "Audit not found" }, { status: 404 });
    }

    const [stats] = await db
      .select({
        totalViews: sql<number>`count(*)::int`,
        avgDurationSeconds: sql<number>`coalesce(round(avg(${auditViews.durationSeconds}))::int, 0)`,
        ctaClicks: sql<number>`coalesce(sum(case when ${auditViews.ctaClicked} then 1 else 0 end)::int, 0)`,
        lastOpenedAt: sql<Date | string | null>`max(${auditViews.viewedAt})`,
      })
      .from(auditViews)
      .where(eq(auditViews.auditId, audit.id));

    const lastOpenedAtValue = stats?.lastOpenedAt
      ? stats.lastOpenedAt instanceof Date
        ? stats.lastOpenedAt.toISOString()
        : String(stats.lastOpenedAt)
      : null;

    return Response.json(
      {
        audit,
        analytics: {
          totalViews: Number(stats?.totalViews ?? 0),
          avgDurationSeconds: Number(stats?.avgDurationSeconds ?? 0),
          ctaClicks: Number(stats?.ctaClicks ?? 0),
          lastOpenedAt: lastOpenedAtValue,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[api/audits/[id]] Unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
