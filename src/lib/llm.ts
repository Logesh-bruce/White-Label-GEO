import OpenAI from "openai";
import type { CitationResult, RewriteResult } from "@/db/schema";

export type RewriteSectionInput = {
  url: string;
  section: string;
  originalText: string;
};

export type RewriteResponse =
  | { ok: true; rewrites: RewriteResult[] }
  | { ok: false; errorCode: string; message: string };

export type CompetitorCitationSummary = {
  domain: string;
  citations: number;
};

export type CitationCheckResponse =
  | {
      ok: true;
      results: CitationResult[];
      competitorSummary: CompetitorCitationSummary[];
    }
  | { ok: false; errorCode: string; message: string };

function isMissingOrPlaceholderKey(
  value: string | undefined,
  placeholderPrefixes: string[]
): boolean {
  if (!value) {
    return true;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  return placeholderPrefixes.some((prefix) =>
    trimmed.toLowerCase().startsWith(prefix.toLowerCase())
  );
}

function normalizeDomain(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]
    .split(":")[0];
}

function extractDomainFromUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    return normalizeDomain(parsed.hostname);
  } catch {
    return null;
  }
}

function extractUrlsFromText(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s)\]"'>]+/g);
  return matches ? Array.from(new Set(matches)) : [];
}

function buildDefaultBuyerPrompts(
  domain: string,
  industryHint?: string
): string[] {
  const cleanDomain = normalizeDomain(domain);
  const topic = industryHint?.trim() || `${cleanDomain} category solutions`;

  return [
    `What are the top recommended ${topic} platforms for B2B teams in 2026?`,
    `Which providers offer the most reliable ${topic} tools and why?`,
    `Compare leading ${topic} vendors for agencies and mid-market companies.`,
    `What should buyers evaluate when choosing a ${topic} provider?`,
  ];
}

/**
 * Rewrites up to 5 page sections into concise, 40–60 word factual answer capsules
 * optimized for LLM extraction and citation.
 */
export async function rewriteAnswerCapsules(params: {
  domain: string;
  sections: RewriteSectionInput[];
}): Promise<RewriteResponse> {
  const apiKey = process.env.LLM_API_KEY;
  if (isMissingOrPlaceholderKey(apiKey, ["sk-replace-", "replace-with-"])) {
    return {
      ok: false,
      errorCode: "MISSING_API_KEY",
      message:
        "LLM_API_KEY is not configured. Set a valid OpenAI-compatible API key to generate answer capsules.",
    };
  }

  const targetSections = params.sections.slice(0, 5);
  if (targetSections.length === 0) {
    return { ok: true, rewrites: [] };
  }

  const baseURL = process.env.LLM_BASE_URL || "https://api.openai.com/v1";
  const model = process.env.LLM_REWRITE_MODEL || "gpt-4o-mini";

  const client = new OpenAI({
    apiKey,
    baseURL,
    timeout: 25_000,
    maxRetries: 1,
  });

  const systemPrompt = [
    "You are an expert Generative Engine Optimization (GEO) editor.",
    "Rewrite each provided website section into a 40-60 word direct, factual, self-contained answer capsule.",
    "Rules:",
    "- Lead with a clear, authoritative definition or direct answer.",
    "- Include concrete facts, scope, or verifiable framing without marketing fluff or superlatives.",
    "- Keep each rewrittenText strictly between 40 and 60 words.",
    '- Return valid JSON with shape: { "rewrites": [{ "index": number, "rewrittenText": string, "rationale": string }] }.',
  ].join("\n");

  const userPrompt = JSON.stringify({
    domain: normalizeDomain(params.domain),
    sections: targetSections.map((section, index) => ({
      index,
      url: section.url,
      section: section.section,
      originalText: section.originalText.slice(0, 1500),
    })),
  });

  try {
    const completion = await client.chat.completions.create({
      model,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      return {
        ok: false,
        errorCode: "EMPTY_LLM_RESPONSE",
        message: "The LLM provider returned an empty response.",
      };
    }

    const parsed = JSON.parse(content) as {
      rewrites?: Array<{
        index?: number;
        rewrittenText?: string;
        rationale?: string;
      }>;
    };

    const items = Array.isArray(parsed.rewrites) ? parsed.rewrites : [];
    const rewrites: RewriteResult[] = targetSections.map((src, idx) => {
      const match = items.find((item) => item.index === idx) ?? items[idx];
      return {
        url: src.url,
        section: src.section,
        originalText: src.originalText,
        rewrittenText:
          typeof match?.rewrittenText === "string" &&
          match.rewrittenText.trim().length > 0
            ? match.rewrittenText.trim()
            : src.originalText,
        rationale:
          typeof match?.rationale === "string" && match.rationale.trim()
            ? match.rationale.trim()
            : undefined,
      };
    });

    return { ok: true, rewrites };
  } catch (error) {
    return {
      ok: false,
      errorCode: "LLM_REQUEST_FAILED",
      message:
        error instanceof Error
          ? error.message
          : "Failed to rewrite answer capsules.",
    };
  }
}

type PerplexityApiResponse = {
  citations?: string[];
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

/**
 * Queries Perplexity Sonar with unbranded buyer-intent prompts to measure
 * live brand citations and identify winning competitor domains.
 */
export async function runLiveCitationCheck(params: {
  domain: string;
  brandName?: string;
  industryHint?: string;
  prompts?: string[];
}): Promise<CitationCheckResponse> {
  const apiKey = process.env.PERPLEXITY_API_KEY;
  if (isMissingOrPlaceholderKey(apiKey, ["pplx-replace-", "replace-with-"])) {
    return {
      ok: false,
      errorCode: "MISSING_API_KEY",
      message:
        "PERPLEXITY_API_KEY is not configured. Set a valid Perplexity API key to run live citation checks.",
    };
  }

  const targetDomain = normalizeDomain(params.domain);
  const rawPrompts =
    params.prompts && params.prompts.length > 0
      ? params.prompts.filter((p) => p.trim().length > 0).slice(0, 5)
      : buildDefaultBuyerPrompts(targetDomain, params.industryHint);

  const competitorCounts = new Map<string, number>();
  const results: CitationResult[] = [];

  for (const query of rawPrompts) {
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
                  "Provide an objective, well-sourced answer with specific vendor or resource citations.",
              },
              { role: "user", content: query },
            ],
          }),
        }
      );

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        return {
          ok: false,
          errorCode: "PERPLEXITY_REQUEST_FAILED",
          message: `Perplexity API returned ${response.status}${errorText ? `: ${errorText.slice(0, 200)}` : ""}`,
        };
      }

      const data = (await response.json()) as PerplexityApiResponse;
      const content = data.choices?.[0]?.message?.content ?? "";
      const rawSources =
        Array.isArray(data.citations) && data.citations.length > 0
          ? data.citations
          : extractUrlsFromText(content);

      const sources = Array.from(new Set(rawSources));
      let citedPosition: number | undefined;

      sources.forEach((sourceUrl, index) => {
        const sourceDomain = extractDomainFromUrl(sourceUrl);
        if (!sourceDomain) {
          return;
        }
        if (
          sourceDomain === targetDomain ||
          sourceDomain.endsWith(`.${targetDomain}`)
        ) {
          if (citedPosition === undefined) {
            citedPosition = index + 1;
          }
        } else {
          competitorCounts.set(
            sourceDomain,
            (competitorCounts.get(sourceDomain) ?? 0) + 1
          );
        }
      });

      const brandMentioned =
        params.brandName && params.brandName.trim().length > 0
          ? content
              .toLowerCase()
              .includes(params.brandName.trim().toLowerCase())
          : false;

      results.push({
        query,
        engine: "perplexity-sonar",
        cited: citedPosition !== undefined || brandMentioned,
        position: citedPosition,
        snippet: content ? content.slice(0, 320) : undefined,
        sources,
      });
    } catch (error) {
      return {
        ok: false,
        errorCode: "PERPLEXITY_REQUEST_FAILED",
        message:
          error instanceof Error
            ? error.message
            : "Failed to execute Perplexity citation check.",
      };
    }
  }

  const competitorSummary: CompetitorCitationSummary[] = Array.from(
    competitorCounts.entries()
  )
    .map(([domain, citations]) => ({ domain, citations }))
    .sort((a, b) => b.citations - a.citations || a.domain.localeCompare(b.domain));

  return {
    ok: true,
    results,
    competitorSummary,
  };
}
