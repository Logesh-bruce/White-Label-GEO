import * as cheerio from "cheerio";
import { safeFetch, validateTargetUrl } from "./ssrf";

export interface CitabilityToolResult {
  wordCount: number;
  shortAnswerCount: number;
  selfContainedPassageCount: number;
  statsCount: number;
  statsPer1000Words: number;
  outboundCitationsCount: number;
  score: number;
  tips: string[];
}

export interface JsonLdBlock {
  index: number;
  types: string[];
  raw: unknown;
}

export interface JsonLdExtractionResult {
  blocks: JsonLdBlock[];
  detectedTypes: string[];
  sameAsLinks: string[];
  missingEntities: string[];
}

const URL_RE = /https?:\/\/[^\s<>"{}|\\^`[\]()]+/gi;
const DOMAIN_RE =
  /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|edu|gov|io|ai|co|dev|uk|in|us|de|fr|ca|au)\b/gi;
const STAT_RE =
  /(?:[$€£¥₹]\s?\d+(?:[.,]\d+)*(?:[kKmMbBtT])?|\b\d+(?:[.,]\d+)*%|\b(?:19|20)\d{2}\b|\b\d+(?:[.,]\d+)*(?:x|X|[kKmMbBtT])?\b)/g;

const REQUIRED_SCHEMA_ENTITIES = [
  "Organization",
  "WebSite",
  "FAQPage",
] as const;

function splitParagraphs(text: string): string[] {
  const normalized = text.trim();
  if (!normalized) return [];

  const doubleBreakParagraphs = normalized
    .split(/\r?\n\s*\r?\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (doubleBreakParagraphs.length > 1) {
    return doubleBreakParagraphs;
  }

  // Fallback for pasted text using single newlines between paragraphs.
  const singleBreakParagraphs = normalized
    .split(/\r?\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return singleBreakParagraphs.length > 1
    ? singleBreakParagraphs
    : doubleBreakParagraphs;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * Pure deterministic analyzer for pasted article or landing-page text.
 * Scores AI citability (0-25) based on direct-answer blocks, self-contained
 * passages, verifiable statistics density, and outbound citations.
 */
export function analyzeTextCitability(text: string): CitabilityToolResult {
  const trimmed = text.trim();
  const wordCount = countWords(trimmed);
  const paragraphs = splitParagraphs(trimmed);

  let shortAnswerCount = 0;
  let idealShortAnswerCount = 0;
  let selfContainedPassageCount = 0;
  let idealPassageCount = 0;

  for (const paragraph of paragraphs) {
    const words = countWords(paragraph);
    if (words >= 35 && words <= 65) {
      shortAnswerCount += 1;
      if (words >= 40 && words <= 60) {
        idealShortAnswerCount += 1;
      }
    }
    if (words >= 120 && words <= 180) {
      selfContainedPassageCount += 1;
      if (words >= 130 && words <= 170) {
        idealPassageCount += 1;
      }
    }
  }

  // Detect outbound URLs and standalone domain mentions before stripping URLs for stat counting.
  const urlMatches = trimmed.match(URL_RE) ?? [];
  const textWithoutUrls = trimmed.replace(URL_RE, " ");
  const domainMatches = textWithoutUrls.match(DOMAIN_RE) ?? [];

  const uniqueCitations = new Set<string>();
  for (const rawUrl of urlMatches) {
    uniqueCitations.add(rawUrl.replace(/[.,;:!?]+$/, "").toLowerCase());
  }
  for (const rawDomain of domainMatches) {
    uniqueCitations.add(rawDomain.toLowerCase());
  }
  const outboundCitationsCount = uniqueCitations.size;

  const statMatches = textWithoutUrls.match(STAT_RE) ?? [];
  const statsCount = statMatches.length;
  const statsPer1000Words =
    wordCount > 0 ? Number(((statsCount / wordCount) * 1000).toFixed(1)) : 0;

  // Deterministic 0-25 scoring rubric.
  let shortAnswerScore = 0;
  if (shortAnswerCount >= 3) {
    shortAnswerScore = 8;
  } else if (shortAnswerCount === 2) {
    shortAnswerScore = 6;
  } else if (shortAnswerCount === 1) {
    shortAnswerScore = 3;
  }

  let passageScore = 0;
  if (selfContainedPassageCount >= 2) {
    passageScore = 7;
  } else if (selfContainedPassageCount === 1) {
    passageScore = 4;
  }

  let statsScore = 0;
  if (statsPer1000Words >= 8) {
    statsScore = 5;
  } else if (statsPer1000Words >= 4) {
    statsScore = 3;
  } else if (statsPer1000Words >= 1) {
    statsScore = 1;
  }

  let citationsScore = 0;
  if (outboundCitationsCount >= 3) {
    citationsScore = 5;
  } else if (outboundCitationsCount === 2) {
    citationsScore = 3;
  } else if (outboundCitationsCount === 1) {
    citationsScore = 2;
  }

  const score = Math.min(
    25,
    shortAnswerScore + passageScore + statsScore + citationsScore
  );

  const tips: string[] = [];

  if (wordCount < 250) {
    tips.push(
      `Expand content depth (currently ${wordCount} words). Aim for at least 400-800 words with clear Q&A sections so AI engines have enough context to cite.`
    );
  }

  if (shortAnswerCount === 0) {
    tips.push(
      "Add 2-3 concise direct-answer paragraphs (35-65 words, ideally 40-60 words) right after question headings so LLMs can extract clean, quotable summaries."
    );
  } else if (idealShortAnswerCount === 0 || shortAnswerCount < 2) {
    tips.push(
      `You have ${shortAnswerCount} short-answer block(s) (35-65 words). Aim for at least 2-3 tight 40-60 word direct answers immediately following H2/H3 questions.`
    );
  }

  if (selfContainedPassageCount === 0) {
    tips.push(
      "Include at least 1-2 self-contained explanatory passages (120-180 words, ideally 130-170 words) that make sense on their own without needing surrounding paragraphs."
    );
  } else if (idealPassageCount === 0) {
    tips.push(
      "Tighten your 120-180 word passages closer to the 130-170 word sweet spot so retrieval-augmented generation (RAG) chunkers capture complete thoughts."
    );
  }

  if (statsPer1000Words < 4) {
    tips.push(
      `Increase verifiable data density (currently ${statsPer1000Words} stats per 1,000 words). Add specific percentages, benchmark numbers, currency figures, or study years.`
    );
  }

  if (outboundCitationsCount < 2) {
    tips.push(
      `Add authoritative outbound citations (currently ${outboundCitationsCount} detected). Linking to primary research, documentation, or standards bodies increases AI trust signals.`
    );
  }

  if (tips.length === 0) {
    tips.push(
      "Strong citability structure: your text pairs 40-60 word direct answers with 130-170 word self-contained passages, verifiable stats, and outbound citations."
    );
  }

  return {
    wordCount,
    shortAnswerCount,
    selfContainedPassageCount,
    statsCount,
    statsPer1000Words,
    outboundCitationsCount,
    score,
    tips,
  };
}

function normalizeSchemaType(rawType: string): string {
  const trimmed = rawType.trim();
  return trimmed.replace(/^https?:\/\/schema\.org\//i, "");
}

function collectJsonLdSignals(
  node: unknown,
  types: Set<string>,
  sameAs: Set<string>
): void {
  if (!node) return;

  if (Array.isArray(node)) {
    for (const item of node) {
      collectJsonLdSignals(item, types, sameAs);
    }
    return;
  }

  if (typeof node !== "object") return;

  const record = node as Record<string, unknown>;

  const rawType = record["@type"];
  if (typeof rawType === "string") {
    const normalized = normalizeSchemaType(rawType);
    if (normalized) types.add(normalized);
  } else if (Array.isArray(rawType)) {
    for (const t of rawType) {
      if (typeof t === "string") {
        const normalized = normalizeSchemaType(t);
        if (normalized) types.add(normalized);
      }
    }
  }

  const rawSameAs = record["sameAs"];
  if (typeof rawSameAs === "string" && rawSameAs.trim()) {
    sameAs.add(rawSameAs.trim());
  } else if (Array.isArray(rawSameAs)) {
    for (const link of rawSameAs) {
      if (typeof link === "string" && link.trim()) {
        sameAs.add(link.trim());
      }
    }
  }

  if (Array.isArray(record["@graph"])) {
    collectJsonLdSignals(record["@graph"], types, sameAs);
  }

  for (const [key, value] of Object.entries(record)) {
    if (key === "@type" || key === "sameAs" || key === "@graph") continue;
    if (value && typeof value === "object") {
      collectJsonLdSignals(value, types, sameAs);
    }
  }
}

/**
 * Fetches a target URL safely (SSRF-guarded) and extracts all JSON-LD blocks,
 * detected schema.org `@type`s, `sameAs` entity links, and missing core entities.
 */
export async function extractJsonLdFromUrl(
  rawUrl: string
): Promise<JsonLdExtractionResult> {
  const validatedUrl = await validateTargetUrl(rawUrl);
  const fetched = await safeFetch(validatedUrl.toString(), {
    headers: {
      Accept: "text/html,application/xhtml+xml",
    },
  });

  const $ = cheerio.load(fetched.body);
  const blocks: JsonLdBlock[] = [];
  const allTypes = new Set<string>();
  const allSameAs = new Set<string>();

  $('script[type="application/ld+json"]').each((index, el) => {
    const rawContent = $(el).html()?.trim();
    if (!rawContent) return;

    try {
      const parsed: unknown = JSON.parse(rawContent);
      const blockTypes = new Set<string>();
      const blockSameAs = new Set<string>();
      collectJsonLdSignals(parsed, blockTypes, blockSameAs);

      for (const t of blockTypes) allTypes.add(t);
      for (const s of blockSameAs) allSameAs.add(s);

      blocks.push({
        index,
        types: Array.from(blockTypes),
        raw: parsed,
      });
    } catch {
      // Skip malformed JSON-LD script blocks without failing the extraction.
    }
  });

  const detectedTypes = Array.from(allTypes);
  const sameAsLinks = Array.from(allSameAs);

  const missingEntities: string[] = [];
  for (const requiredEntity of REQUIRED_SCHEMA_ENTITIES) {
    if (!allTypes.has(requiredEntity)) {
      missingEntities.push(requiredEntity);
    }
  }
  if (sameAsLinks.length === 0) {
    missingEntities.push("sameAs");
  }

  return {
    blocks,
    detectedTypes,
    sameAsLinks,
    missingEntities,
  };
}
