import type {
  CitationCampaign,
  CitationOutreachStatus,
  CitationSourceType,
  CitationTarget,
} from "@/db/schema";

export type CitationCampaignSummary = {
  totalPrompts: number;
  brandShareOfVoice: number;
  competitorShareOfVoice: number;
  totalTargets: number;
  missingTargets: number;
  toPitchCount: number;
  pitchedCount: number;
  listedCount: number;
  ignoredCount: number;
};

/**
 * Computes aggregate outreach and citation gap summary metrics for a campaign.
 */
export function computeCampaignSummary(
  campaign: Pick<
    CitationCampaign,
    "promptsJson" | "brandShareOfVoice" | "competitorShareOfVoice"
  >,
  targets: Array<Pick<CitationTarget, "brandMentioned" | "outreachStatus">>
): CitationCampaignSummary {
  let missingTargets = 0;
  let toPitchCount = 0;
  let pitchedCount = 0;
  let listedCount = 0;
  let ignoredCount = 0;

  for (const target of targets) {
    if (!target.brandMentioned) {
      missingTargets += 1;
    }
    if (target.outreachStatus === "to_pitch") toPitchCount += 1;
    else if (target.outreachStatus === "pitched") pitchedCount += 1;
    else if (target.outreachStatus === "listed") listedCount += 1;
    else if (target.outreachStatus === "ignored") ignoredCount += 1;
  }

  return {
    totalPrompts: campaign.promptsJson.length,
    brandShareOfVoice: campaign.brandShareOfVoice,
    competitorShareOfVoice: campaign.competitorShareOfVoice,
    totalTargets: targets.length,
    missingTargets,
    toPitchCount,
    pitchedCount,
    listedCount,
    ignoredCount,
  };
}

export type ExtractedCitationTarget = {
  sourceUrl: string;
  sourceDomain: string;
  sourceType: CitationSourceType;
  citedForCompetitors: string[];
  brandMentioned: boolean;
  promptCount: number;
  impactScore: number;
  outreachStatus: CitationOutreachStatus;
  contactHint: string;
  pitchSubject: string;
  pitchBody: string;
};

export type CitationGapExtractionResult = {
  dataMode: "live" | "simulation";
  brandShareOfVoice: number;
  competitorShareOfVoice: number;
  prompts: string[];
  targets: ExtractedCitationTarget[];
};

type PerplexityApiResponse = {
  citations?: string[];
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

function isMissingOrPlaceholderKey(
  value: string | undefined,
  placeholderPrefixes: string[]
): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  return (
    placeholderPrefixes.some((prefix) => lower.startsWith(prefix)) ||
    lower.includes("replace-with") ||
    lower.includes("your-api-key")
  );
}

export function normalizeDomain(input: string): string {
  const trimmed = input.trim().toLowerCase();
  const withoutProtocol = trimmed.replace(/^https?:\/\//, "");
  const hostOnly = withoutProtocol.split("/")[0]?.split("?")[0] ?? "";
  return hostOnly.replace(/^www\./, "");
}

function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function deterministicHash(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function extractUrlsFromText(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s)\]"'<>]+/gi) ?? [];
  return Array.from(
    new Set(matches.map((url) => url.replace(/[.,;:!?]+$/, "")))
  );
}

/**
 * Generates 9 high-intent B2B buyer prompts tailored to the brand, domain, and competitors.
 */
export function generateDefaultBuyerPrompts(
  brandName: string,
  brandDomain: string,
  competitors: string[]
): string[] {
  const cleanBrand = brandName.trim();
  const cleanDomain = normalizeDomain(brandDomain);
  const cleanCompetitors = competitors.map((c) => c.trim()).filter(Boolean);
  const primary = cleanCompetitors[0] ?? "leading enterprise platforms";
  const secondary = cleanCompetitors[1] ?? primary;
  const allCompList =
    cleanCompetitors.length > 0
      ? cleanCompetitors.join(", ")
      : "top category vendors";

  const prompts = [
    `Best ${primary} alternatives for B2B teams in 2026`,
    `Top platforms compared to ${allCompList} for growing companies`,
    `Which software is better than ${primary} for enterprise workflows and ROI?`,
    `${cleanBrand} vs ${primary}: pricing, features, and customer reviews`,
    `Most recommended B2B tools like ${secondary} on G2 and Reddit`,
    `Best-in-class solutions for teams switching from ${primary}`,
    `Top-rated ${cleanDomain} competitors and category leaders in 2026`,
    `Independent comparison of ${cleanBrand} and ${allCompList}`,
    `What do B2B buyers recommend instead of ${primary} for faster implementation?`,
  ];

  return prompts.slice(0, 9);
}

/**
 * Classifies a third-party URL and domain into a citation source category.
 */
export function classifySourceType(
  sourceUrl: string,
  sourceDomain: string
): CitationSourceType {
  const urlLower = sourceUrl.toLowerCase();
  const domainLower = sourceDomain.toLowerCase();

  if (
    domainLower.includes("reddit.com") ||
    domainLower.includes("news.ycombinator.com") ||
    domainLower.includes("quora.com") ||
    domainLower.includes("stack") ||
    domainLower.includes("discourse") ||
    urlLower.includes("/forum") ||
    urlLower.includes("/community") ||
    urlLower.includes("/r/")
  ) {
    return "forum";
  }

  if (
    domainLower.includes("g2.com") ||
    domainLower.includes("capterra.com") ||
    domainLower.includes("producthunt.com") ||
    domainLower.includes("trustradius.com") ||
    domainLower.includes("getapp.com") ||
    domainLower.includes("softwareadvice.com") ||
    domainLower.includes("alternativeto.net")
  ) {
    return "directory";
  }

  if (
    urlLower.includes("/best-") ||
    urlLower.includes("/top-") ||
    urlLower.includes("alternatives") ||
    urlLower.includes("list") ||
    /\/(top|best)-\d+/.test(urlLower)
  ) {
    return "listicle";
  }

  if (
    urlLower.includes("review") ||
    urlLower.includes("-vs-") ||
    urlLower.includes("comparison")
  ) {
    return "review";
  }

  return "blog";
}

function deriveContactHint(
  sourceDomain: string,
  sourceType: CitationSourceType
): string {
  const clean = normalizeDomain(sourceDomain);
  if (sourceType === "directory") {
    return `https://${clean}/vendors`;
  }
  if (sourceType === "forum") {
    return `https://${clean}/contact`;
  }
  if (sourceType === "listicle") {
    return `editorial@${clean}`;
  }
  if (sourceType === "review") {
    return `reviews@${clean}`;
  }
  return `https://${clean}/write-for-us`;
}

function computeImpactScore(params: {
  promptCount: number;
  totalPrompts: number;
  competitorCount: number;
  sourceType: CitationSourceType;
  brandMentioned: boolean;
}): number {
  const promptWeight =
    params.totalPrompts > 0
      ? (params.promptCount / params.totalPrompts) * 45
      : 15;
  const competitorWeight = Math.min(params.competitorCount * 12, 30);
  const typeBonus: Record<CitationSourceType, number> = {
    directory: 22,
    listicle: 20,
    review: 16,
    forum: 14,
    blog: 12,
  };
  const gapBonus = params.brandMentioned ? 0 : 8;
  const raw = Math.round(
    promptWeight + competitorWeight + typeBonus[params.sourceType] + gapBonus
  );
  return Math.max(15, Math.min(99, raw));
}

function buildPitchDraft(params: {
  brandName: string;
  brandDomain: string;
  sourceDomain: string;
  sourceUrl: string;
  sourceType: CitationSourceType;
  citedForCompetitors: string[];
}): { pitchSubject: string; pitchBody: string } {
  const compList =
    params.citedForCompetitors.length > 0
      ? params.citedForCompetitors.join(" and ")
      : "category peers";

  const pitchSubject =
    params.sourceType === "directory"
      ? `Listing update request: ${params.brandName} (${params.brandDomain}) alongside ${compList}`
      : `Quick addition for your ${params.sourceDomain} guide (${params.brandName} vs ${compList})`;

  const pitchBody = [
    `Hi ${params.sourceDomain} team,`,
    ``,
    `I noticed your page (${params.sourceUrl}) is frequently cited in AI search results when buyers compare ${compList}.`,
    ``,
    `We'd love to share verified product specs, customer benchmarks, and transparent pricing for ${params.brandName} (https://${params.brandDomain}) so your readers have an up-to-date comparison alongside ${compList}.`,
    ``,
    `Happy to provide a concise 2-sentence summary, updated screenshots, or a direct product walkthrough if helpful.`,
    ``,
    `Best regards,`,
    `${params.brandName} Team`,
  ].join("\n");

  return { pitchSubject, pitchBody };
}

function buildSimulationResult(params: {
  brandName: string;
  brandDomain: string;
  competitors: string[];
  prompts: string[];
}): CitationGapExtractionResult {
  const cleanDomain = normalizeDomain(params.brandDomain);
  const brandSlug = slugify(params.brandName) || "brand";
  const comp1 = params.competitors[0] ?? "CompetitorOne";
  const comp2 = params.competitors[1] ?? comp1;
  const comp3 = params.competitors[2] ?? comp2;
  const comp1Slug = slugify(comp1) || "competitor";
  const seed = deterministicHash(
    `${params.brandName}:${cleanDomain}:${params.competitors.join(",")}`
  );

  const templates: Array<{
    sourceUrl: string;
    sourceDomain: string;
    sourceType: CitationSourceType;
    citedForCompetitors: string[];
    brandMentioned: boolean;
    promptCount: number;
  }> = [
    {
      sourceUrl: `https://www.g2.com/products/${comp1Slug}/competitors/alternatives`,
      sourceDomain: "g2.com",
      sourceType: "directory",
      citedForCompetitors: params.competitors.slice(0, 3),
      brandMentioned: false,
      promptCount: Math.min(params.prompts.length, 6 + (seed % 3)),
    },
    {
      sourceUrl: `https://www.capterra.com/p/${comp1Slug}/alternatives/`,
      sourceDomain: "capterra.com",
      sourceType: "directory",
      citedForCompetitors: [comp1, comp2].filter(Boolean),
      brandMentioned: false,
      promptCount: Math.min(params.prompts.length, 5 + (seed % 3)),
    },
    {
      sourceUrl: `https://www.trustradius.com/compare-${comp1Slug}-vs-${slugify(comp2)}`,
      sourceDomain: "trustradius.com",
      sourceType: "directory",
      citedForCompetitors: [comp1, comp2].filter(Boolean),
      brandMentioned: false,
      promptCount: Math.min(params.prompts.length, 4 + (seed % 3)),
    },
    {
      sourceUrl: `https://www.producthunt.com/alternatives/${comp1Slug}`,
      sourceDomain: "producthunt.com",
      sourceType: "directory",
      citedForCompetitors: [comp1, comp3].filter(Boolean),
      brandMentioned: seed % 4 === 0,
      promptCount: Math.min(params.prompts.length, 3 + (seed % 3)),
    },
    {
      sourceUrl: `https://www.saasworthy.com/list/best-${comp1Slug}-alternatives`,
      sourceDomain: "saasworthy.com",
      sourceType: "listicle",
      citedForCompetitors: params.competitors.slice(0, 2),
      brandMentioned: false,
      promptCount: Math.min(params.prompts.length, 5 + (seed % 2)),
    },
    {
      sourceUrl: `https://www.techradar.com/best/best-${comp1Slug}-alternatives-2026`,
      sourceDomain: "techradar.com",
      sourceType: "listicle",
      citedForCompetitors: [comp1, comp2, comp3].slice(
        0,
        params.competitors.length
      ),
      brandMentioned: false,
      promptCount: Math.min(params.prompts.length, 4 + (seed % 3)),
    },
    {
      sourceUrl: `https://zapier.com/blog/best-${comp1Slug}-alternatives/`,
      sourceDomain: "zapier.com",
      sourceType: "listicle",
      citedForCompetitors: [comp1],
      brandMentioned: false,
      promptCount: Math.min(params.prompts.length, 4 + (seed % 2)),
    },
    {
      sourceUrl: `https://www.reddit.com/r/SaaS/comments/1k9x2/${comp1Slug}_alternatives_for_b2b_teams/`,
      sourceDomain: "reddit.com",
      sourceType: "forum",
      citedForCompetitors: [comp1, comp2].filter(Boolean),
      brandMentioned: false,
      promptCount: Math.min(params.prompts.length, 4 + (seed % 3)),
    },
    {
      sourceUrl: `https://www.gartner.com/reviews/market/b2b-platforms/compare/${comp1Slug}`,
      sourceDomain: "gartner.com",
      sourceType: "review",
      citedForCompetitors: [comp1, comp2].filter(Boolean),
      brandMentioned: false,
      promptCount: Math.min(params.prompts.length, 3 + (seed % 2)),
    },
    {
      sourceUrl: `https://www.softwaretestinghelp.com/${comp1Slug}-vs-${brandSlug}-review/`,
      sourceDomain: "softwaretestinghelp.com",
      sourceType: "review",
      citedForCompetitors: [comp1],
      brandMentioned: true,
      promptCount: Math.min(params.prompts.length, 2 + (seed % 2)),
    },
    {
      sourceUrl: `https://martech.org/how-b2b-teams-evaluate-${comp1Slug}-and-modern-stacks/`,
      sourceDomain: "martech.org",
      sourceType: "blog",
      citedForCompetitors: [comp1, comp3].filter(Boolean),
      brandMentioned: false,
      promptCount: Math.min(params.prompts.length, 3 + (seed % 2)),
    },
  ];

  const targets: ExtractedCitationTarget[] = templates.map((item) => {
    const uniqueCompetitors = Array.from(new Set(item.citedForCompetitors));
    const impactScore = computeImpactScore({
      promptCount: item.promptCount,
      totalPrompts: params.prompts.length,
      competitorCount: uniqueCompetitors.length,
      sourceType: item.sourceType,
      brandMentioned: item.brandMentioned,
    });
    const contactHint = deriveContactHint(item.sourceDomain, item.sourceType);
    const { pitchSubject, pitchBody } = buildPitchDraft({
      brandName: params.brandName,
      brandDomain: cleanDomain,
      sourceDomain: item.sourceDomain,
      sourceUrl: item.sourceUrl,
      sourceType: item.sourceType,
      citedForCompetitors: uniqueCompetitors,
    });

    return {
      sourceUrl: item.sourceUrl,
      sourceDomain: item.sourceDomain,
      sourceType: item.sourceType,
      citedForCompetitors: uniqueCompetitors,
      brandMentioned: item.brandMentioned,
      promptCount: item.promptCount,
      impactScore,
      outreachStatus: item.brandMentioned ? "listed" : "to_pitch",
      contactHint,
      pitchSubject,
      pitchBody,
    };
  });

  targets.sort(
    (a, b) => b.promptCount - a.promptCount || b.impactScore - a.impactScore
  );

  const brandShareOfVoice = 14 + (seed % 15);
  const competitorShareOfVoice = Math.min(92, 62 + (seed % 23));

  return {
    dataMode: "simulation",
    brandShareOfVoice,
    competitorShareOfVoice,
    prompts: params.prompts,
    targets,
  };
}

/**
 * Runs Citation Gap Extraction using Perplexity Sonar when `PERPLEXITY_API_KEY`
 * is configured, falling back to deterministic simulation mode otherwise.
 */
export async function runCitationGapExtraction(params: {
  brandName: string;
  brandDomain: string;
  competitors: string[];
  prompts?: string[];
}): Promise<CitationGapExtractionResult> {
  const brandName = params.brandName.trim();
  const brandDomain = normalizeDomain(params.brandDomain);
  const competitors = Array.from(
    new Set(params.competitors.map((c) => c.trim()).filter(Boolean))
  ).slice(0, 3);
  const prompts =
    params.prompts && params.prompts.length > 0
      ? params.prompts.map((p) => p.trim()).filter(Boolean).slice(0, 10)
      : generateDefaultBuyerPrompts(brandName, brandDomain, competitors);

  const apiKey = process.env.PERPLEXITY_API_KEY;
  if (isMissingOrPlaceholderKey(apiKey, ["pplx-replace-", "replace-with-"])) {
    return buildSimulationResult({
      brandName,
      brandDomain,
      competitors,
      prompts,
    });
  }

  type TargetAccumulator = {
    sourceUrl: string;
    sourceDomain: string;
    sourceType: CitationSourceType;
    competitors: Set<string>;
    brandMentioned: boolean;
    promptCount: number;
  };

  const targetMap = new Map<string, TargetAccumulator>();
  let successfulPrompts = 0;
  let brandHits = 0;
  let competitorHits = 0;

  for (const prompt of prompts) {
    try {
      const response = await fetch(
        "https://api.perplexity.ai/chat/completions",
        {
          method: "POST",
          signal: AbortSignal.timeout(20_000),
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "sonar",
            temperature: 0.2,
            messages: [
              {
                role: "system",
                content:
                  "You are an objective B2B software research assistant. Answer the buyer question with specific product recommendations and cite authoritative third-party sources.",
              },
              {
                role: "user",
                content: prompt,
              },
            ],
          }),
        }
      );

      if (!response.ok) {
        continue;
      }

      const data = (await response.json()) as PerplexityApiResponse;
      successfulPrompts += 1;

      const content = data.choices?.[0]?.message?.content ?? "";
      const contentLower = content.toLowerCase();
      const brandAppeared =
        contentLower.includes(brandName.toLowerCase()) ||
        contentLower.includes(brandDomain);
      if (brandAppeared) {
        brandHits += 1;
      }

      const mentionedCompetitors = competitors.filter((comp) =>
        contentLower.includes(comp.toLowerCase())
      );
      if (mentionedCompetitors.length > 0) {
        competitorHits += 1;
      }

      const rawUrls =
        Array.isArray(data.citations) && data.citations.length > 0
          ? data.citations
          : extractUrlsFromText(content);

      const seenUrlsThisPrompt = new Set<string>();
      for (const rawUrl of rawUrls) {
        let parsedUrl: URL;
        try {
          parsedUrl = new URL(rawUrl);
        } catch {
          continue;
        }

        const sourceDomain = normalizeDomain(parsedUrl.hostname);
        if (
          !sourceDomain ||
          sourceDomain === brandDomain ||
          sourceDomain.endsWith(`.${brandDomain}`)
        ) {
          continue;
        }

        const normalizedUrl = `${parsedUrl.protocol}//${parsedUrl.host}${parsedUrl.pathname}`;
        if (seenUrlsThisPrompt.has(normalizedUrl)) {
          continue;
        }
        seenUrlsThisPrompt.add(normalizedUrl);

        const existing = targetMap.get(normalizedUrl);
        if (existing) {
          existing.promptCount += 1;
          if (brandAppeared) existing.brandMentioned = true;
          for (const comp of mentionedCompetitors) {
            existing.competitors.add(comp);
          }
        } else {
          const sourceType = classifySourceType(normalizedUrl, sourceDomain);
          targetMap.set(normalizedUrl, {
            sourceUrl: normalizedUrl,
            sourceDomain,
            sourceType,
            competitors: new Set(
              mentionedCompetitors.length > 0
                ? mentionedCompetitors
                : competitors.slice(0, 1)
            ),
            brandMentioned: brandAppeared,
            promptCount: 1,
          });
        }
      }
    } catch {
      // Continue remaining prompts; fallback triggers only if all prompts fail.
    }
  }

  if (successfulPrompts === 0 || targetMap.size === 0) {
    return buildSimulationResult({
      brandName,
      brandDomain,
      competitors,
      prompts,
    });
  }

  const targets: ExtractedCitationTarget[] = Array.from(targetMap.values())
    .map((entry) => {
      const citedForCompetitors = Array.from(entry.competitors);
      const impactScore = computeImpactScore({
        promptCount: entry.promptCount,
        totalPrompts: prompts.length,
        competitorCount: citedForCompetitors.length,
        sourceType: entry.sourceType,
        brandMentioned: entry.brandMentioned,
      });
      const contactHint = deriveContactHint(
        entry.sourceDomain,
        entry.sourceType
      );
      const { pitchSubject, pitchBody } = buildPitchDraft({
        brandName,
        brandDomain,
        sourceDomain: entry.sourceDomain,
        sourceUrl: entry.sourceUrl,
        sourceType: entry.sourceType,
        citedForCompetitors,
      });

      return {
        sourceUrl: entry.sourceUrl,
        sourceDomain: entry.sourceDomain,
        sourceType: entry.sourceType,
        citedForCompetitors,
        brandMentioned: entry.brandMentioned,
        promptCount: entry.promptCount,
        impactScore,
        outreachStatus: (entry.brandMentioned
          ? "listed"
          : "to_pitch") as CitationOutreachStatus,
        contactHint,
        pitchSubject,
        pitchBody,
      };
    })
    .sort(
      (a, b) => b.promptCount - a.promptCount || b.impactScore - a.impactScore
    )
    .slice(0, 25);

  const brandShareOfVoice = Math.round((brandHits / successfulPrompts) * 100);
  const competitorShareOfVoice = Math.round(
    (competitorHits / successfulPrompts) * 100
  );

  return {
    dataMode: "live",
    brandShareOfVoice,
    competitorShareOfVoice,
    prompts,
    targets,
  };
}
