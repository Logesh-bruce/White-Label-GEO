import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { citationCampaigns, citationTargets } from "@/db/schema";
import { requireOrgSession } from "@/lib/api-auth";
import { computeCampaignSummary } from "@/lib/citations";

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
      return Response.json({ error: "Invalid campaign ID" }, { status: 400 });
    }

    const [campaign] = await db
      .select()
      .from(citationCampaigns)
      .where(
        and(
          eq(citationCampaigns.id, id),
          eq(citationCampaigns.organizationId, orgSession.org.id)
        )
      )
      .limit(1);

    if (!campaign) {
      return Response.json({ error: "Campaign not found" }, { status: 404 });
    }

    const targets = await db
      .select()
      .from(citationTargets)
      .where(
        and(
          eq(citationTargets.campaignId, campaign.id),
          eq(citationTargets.organizationId, orgSession.org.id)
        )
      )
      .orderBy(
        desc(citationTargets.promptCount),
        desc(citationTargets.impactScore)
      );

    const summary = computeCampaignSummary(campaign, targets);

    return Response.json(
      {
        campaign,
        targets,
        summary,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[api/citations/campaigns/[id]] GET error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
