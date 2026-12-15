import { desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { citationCampaigns, citationTargets } from "@/db/schema";
import { requireOrgSession } from "@/lib/api-auth";
import {
  computeCampaignSummary,
  normalizeDomain,
  runCitationGapExtraction,
} from "@/lib/citations";

const createCampaignSchema = z.object({
  brandName: z
    .string()
    .trim()
    .min(1, "brandName is required")
    .max(120, "brandName must be at most 120 characters"),
  brandDomain: z
    .string()
    .trim()
    .min(2, "brandDomain is required")
    .max(255, "brandDomain must be at most 255 characters"),
  competitors: z
    .array(z.string().trim().min(1, "Competitor name cannot be empty").max(120))
    .min(1, "At least 1 competitor is required")
    .max(3, "At most 3 competitors are allowed"),
  prompts: z
    .array(z.string().trim().min(3, "Prompt must be at least 3 characters").max(300))
    .max(10, "At most 10 prompts are allowed")
    .optional(),
});

export async function GET(request: Request) {
  try {
    const orgSession = await requireOrgSession(request);
    if (!orgSession.ok) {
      return Response.json(
        { error: orgSession.error },
        { status: orgSession.status }
      );
    }

    const campaigns = await db
      .select()
      .from(citationCampaigns)
      .where(eq(citationCampaigns.organizationId, orgSession.org.id))
      .orderBy(desc(citationCampaigns.createdAt))
      .limit(50);

    if (campaigns.length === 0) {
      return Response.json({ campaigns: [] }, { status: 200 });
    }

    const campaignIds = campaigns.map((c) => c.id);
    const allTargets = await db
      .select({
        campaignId: citationTargets.campaignId,
        brandMentioned: citationTargets.brandMentioned,
        outreachStatus: citationTargets.outreachStatus,
      })
      .from(citationTargets)
      .where(inArray(citationTargets.campaignId, campaignIds));

    const targetsByCampaign = new Map<
      string,
      Array<{ brandMentioned: boolean; outreachStatus: "to_pitch" | "pitched" | "listed" | "ignored" }>
    >();

    for (const target of allTargets) {
      const list = targetsByCampaign.get(target.campaignId) ?? [];
      list.push({
        brandMentioned: target.brandMentioned,
        outreachStatus: target.outreachStatus,
      });
      targetsByCampaign.set(target.campaignId, list);
    }

    const result = campaigns.map((campaign) => {
      const targets = targetsByCampaign.get(campaign.id) ?? [];
      return {
        ...campaign,
        summary: computeCampaignSummary(campaign, targets),
      };
    });

    return Response.json({ campaigns: result }, { status: 200 });
  } catch (err) {
    console.error("[api/citations/campaigns] GET error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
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

    const parsed = createCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request payload" },
        { status: 400 }
      );
    }

    const cleanDomain = normalizeDomain(parsed.data.brandDomain);
    if (!cleanDomain || !cleanDomain.includes(".")) {
      return Response.json(
        { error: "Please provide a valid brandDomain (e.g. acme.com)" },
        { status: 400 }
      );
    }

    const extraction = await runCitationGapExtraction({
      brandName: parsed.data.brandName,
      brandDomain: cleanDomain,
      competitors: parsed.data.competitors,
      prompts: parsed.data.prompts,
    });

    const campaignId = crypto.randomUUID();
    const now = new Date();

    const [campaign] = await db
      .insert(citationCampaigns)
      .values({
        id: campaignId,
        organizationId: orgSession.org.id,
        brandName: parsed.data.brandName,
        brandDomain: cleanDomain,
        competitorsJson: parsed.data.competitors,
        promptsJson: extraction.prompts,
        dataMode: extraction.dataMode,
        brandShareOfVoice: extraction.brandShareOfVoice,
        competitorShareOfVoice: extraction.competitorShareOfVoice,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    const targetValues = extraction.targets.map((target) => ({
      id: crypto.randomUUID(),
      campaignId: campaign.id,
      organizationId: orgSession.org.id,
      sourceUrl: target.sourceUrl,
      sourceDomain: target.sourceDomain,
      sourceType: target.sourceType,
      citedForCompetitorsJson: target.citedForCompetitors,
      brandMentioned: target.brandMentioned,
      promptCount: target.promptCount,
      impactScore: target.impactScore,
      outreachStatus: target.outreachStatus,
      contactHint: target.contactHint,
      pitchSubject: target.pitchSubject,
      pitchBody: target.pitchBody,
      createdAt: now,
      updatedAt: now,
    }));

    const insertedTargets =
      targetValues.length > 0
        ? await db.insert(citationTargets).values(targetValues).returning()
        : [];

    const summary = computeCampaignSummary(campaign, insertedTargets);

    return Response.json(
      {
        campaign,
        targets: insertedTargets,
        summary,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[api/citations/campaigns] POST error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}
