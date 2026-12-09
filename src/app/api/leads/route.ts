import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { audits, widgetLeads } from "@/db/schema";
import { requireOrgSession } from "@/lib/api-auth";

export async function GET(request: Request) {
  const orgSession = await requireOrgSession(request);
  if (!orgSession.ok) {
    return Response.json(
      { error: orgSession.error },
      { status: orgSession.status }
    );
  }

  const leads = await db
    .select({
      id: widgetLeads.id,
      orgId: widgetLeads.orgId,
      prospectEmail: widgetLeads.prospectEmail,
      prospectName: widgetLeads.prospectName,
      targetUrl: widgetLeads.targetUrl,
      auditId: widgetLeads.auditId,
      overallScore: widgetLeads.overallScore,
      status: widgetLeads.status,
      createdAt: widgetLeads.createdAt,
      publicSlug: audits.publicSlug,
    })
    .from(widgetLeads)
    .leftJoin(audits, eq(widgetLeads.auditId, audits.id))
    .where(eq(widgetLeads.orgId, orgSession.org.id))
    .orderBy(desc(widgetLeads.createdAt))
    .limit(100);

  return Response.json(
    {
      leads,
      orgSlug: orgSession.org.slug,
    },
    { status: 200 }
  );
}
