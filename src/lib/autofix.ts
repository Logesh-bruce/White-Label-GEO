import type { AutofixArtifact } from "@/db/schema";

export interface AutofixPageLink {
  url: string;
  title: string;
}

export interface AutofixQuestionItem {
  question: string;
  answer?: string;
}

export interface AutofixContext {
  targetUrl: string;
  origin: string;
  domain: string;
  title: string;
  description: string;
  h1: string;
  orgName: string;
  sameAs: string[];
  internalLinks: AutofixPageLink[];
  questionHeadings: AutofixQuestionItem[];
  rawRobotsTxt: string | null;
  hasLlmsTxt: boolean;
  sitemapUrl: string;
}

const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
  "CCBot",
] as const;

const AI_CRAWLER_SET = new Set(AI_CRAWLERS.map((c) => c.toLowerCase()));

function buildLlmsTxtArtifact(ctx: AutofixContext): AutofixArtifact {
  const siteHeading = ctx.orgName || ctx.title || ctx.domain;
  const summary =
    ctx.description ||
    (ctx.h1
      ? `${siteHeading} — ${ctx.h1}`
      : `Official web presence and documentation for ${ctx.domain}.`);

  const lines: string[] = [
    `# ${siteHeading}`,
    "",
    `> ${summary}`,
    "",
    `Canonical URL: ${ctx.origin}/`,
    "",
  ];

  const uniqueLinks = new Map<string, string>();
  for (const item of ctx.internalLinks) {
    if (!uniqueLinks.has(item.url)) {
      uniqueLinks.set(item.url, item.title || item.url);
    }
  }

  if (uniqueLinks.size > 0) {
    lines.push("## Key Pages", "");
    for (const [url, title] of Array.from(uniqueLinks.entries()).slice(0, 12)) {
      const cleanTitle = title.replace(/\s+/g, " ").trim();
      lines.push(`- [${cleanTitle}](${url})`);
    }
    lines.push("");
  }

  if (ctx.sameAs.length > 0) {
    lines.push("## Official Profiles", "");
    for (const profileUrl of ctx.sameAs.slice(0, 8)) {
      lines.push(`- ${profileUrl}`);
    }
    lines.push("");
  }

  lines.push("## Sitemap", "", `- [XML Sitemap](${ctx.sitemapUrl})`, "");

  return {
    type: "llms_txt",
    filename: "llms.txt",
    description: ctx.hasLlmsTxt
      ? "Enhanced /llms.txt markdown index generated from your live site structure."
      : "Place this file at your domain root (/llms.txt) so AI assistants can discover your key pages.",
    content: lines.join("\n"),
  };
}

/**
 * Parses existing robots.txt and strips any existing User-agent blocks that target
 * one of the managed AI crawlers or duplicate Sitemap lines, preserving all other rules.
 */
function extractNonConflictingRobotsRules(rawRobotsTxt: string | null): string[] {
  if (!rawRobotsTxt || !rawRobotsTxt.trim()) {
    return ["User-agent: *", "Allow: /"];
  }

  const lines = rawRobotsTxt.split(/\r?\n/);
  const keptLines: string[] = [];

  let currentGroupAgents: string[] = [];
  let currentGroupLines: string[] = [];
  let inGroup = false;

  const flushGroup = () => {
    if (!inGroup && currentGroupLines.length === 0) return;
    const onlyAiAgents =
      currentGroupAgents.length > 0 &&
      currentGroupAgents.every((a) => AI_CRAWLER_SET.has(a.toLowerCase()));

    if (!onlyAiAgents && currentGroupLines.length > 0) {
      // Remove individual AI crawler User-agent lines if mixed in a multi-agent group
      const filtered = currentGroupLines.filter((line) => {
        const match = line.match(/^\s*user-agent\s*:\s*(.+)$/i);
        if (!match) return true;
        return !AI_CRAWLER_SET.has(match[1].trim().toLowerCase());
      });
      if (filtered.some((l) => /^\s*user-agent\s*:/i.test(l))) {
        keptLines.push(...filtered, "");
      }
    }
    currentGroupAgents = [];
    currentGroupLines = [];
    inGroup = false;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushGroup();
      continue;
    }
    if (trimmed.startsWith("#")) {
      if (!inGroup) {
        keptLines.push(rawLine);
      } else {
        currentGroupLines.push(rawLine);
      }
      continue;
    }
    if (/^sitemap\s*:/i.test(trimmed)) {
      // Sitemap is appended cleanly at the end
      continue;
    }

    const uaMatch = trimmed.match(/^user-agent\s*:\s*(.+)$/i);
    if (uaMatch) {
      const hasNonUaDirectives = currentGroupLines.some(
        (l) => !/^\s*(user-agent|#)/i.test(l)
      );
      if (hasNonUaDirectives) {
        flushGroup();
      }
      inGroup = true;
      currentGroupAgents.push(uaMatch[1].trim());
      currentGroupLines.push(rawLine);
    } else {
      inGroup = true;
      currentGroupLines.push(rawLine);
    }
  }
  flushGroup();

  while (keptLines.length > 0 && keptLines[keptLines.length - 1] === "") {
    keptLines.pop();
  }

  return keptLines.length > 0 ? keptLines : ["User-agent: *", "Allow: /"];
}

function buildRobotsTxtArtifact(ctx: AutofixContext): AutofixArtifact {
  const preserved = extractNonConflictingRobotsRules(ctx.rawRobotsTxt);
  const aiBlocks: string[] = [
    "",
    "# AI Search & Answer Engine Crawlers (White-Label GEO)",
  ];

  for (const crawler of AI_CRAWLERS) {
    aiBlocks.push(`User-agent: ${crawler}`, "Allow: /", "");
  }

  aiBlocks.push(`Sitemap: ${ctx.sitemapUrl}`);

  return {
    type: "robots_txt",
    filename: "robots.txt",
    description:
      "AI-crawler-friendly robots.txt preserving your existing rules while explicitly allowing major LLM search & answer bots.",
    content: [...preserved, ...aiBlocks].join("\n"),
  };
}

function buildJsonLdArtifact(ctx: AutofixContext): AutofixArtifact {
  const orgName = ctx.orgName || ctx.title || ctx.domain;
  const description =
    ctx.description ||
    ctx.h1 ||
    `${orgName} — official website and information hub.`;

  const organizationNode: Record<string, unknown> = {
    "@type": "Organization",
    "@id": `${ctx.origin}/#organization`,
    name: orgName,
    url: `${ctx.origin}/`,
    description,
  };

  if (ctx.sameAs.length > 0) {
    organizationNode.sameAs = ctx.sameAs;
  }

  const faqItems: Array<{
    "@type": "Question";
    name: string;
    acceptedAnswer: { "@type": "Answer"; text: string };
  }> = [];

  for (const q of ctx.questionHeadings.slice(0, 5)) {
    const cleanQ = q.question.replace(/\s+/g, " ").trim();
    if (!cleanQ) continue;
    const cleanA =
      q.answer && q.answer.trim().length > 0
        ? q.answer.replace(/\s+/g, " ").trim()
        : `${orgName} addresses "${cleanQ}" on ${ctx.origin}/. Visit ${ctx.origin}/ for full details.`;
    faqItems.push({
      "@type": "Question",
      name: cleanQ.endsWith("?") ? cleanQ : `${cleanQ}?`,
      acceptedAnswer: {
        "@type": "Answer",
        text: cleanA,
      },
    });
  }

  if (faqItems.length === 0) {
    faqItems.push(
      {
        "@type": "Question",
        name: `What is ${orgName}?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: description,
        },
      },
      {
        "@type": "Question",
        name: `Where can I learn more about ${orgName}?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `Explore official resources, documentation, and updates directly at ${ctx.origin}/.`,
        },
      }
    );
  }

  const faqNode = {
    "@type": "FAQPage",
    "@id": `${ctx.origin}/#faq`,
    mainEntity: faqItems,
  };

  const payload = {
    "@context": "https://schema.org",
    "@graph": [organizationNode, faqNode],
  };

  const scriptSnippet = `<script type="application/ld+json">\n${JSON.stringify(
    payload,
    null,
    2
  )}\n</script>`;

  return {
    type: "json_ld",
    filename: "schema-org-faq.json",
    description:
      "Drop-in Organization + FAQPage JSON-LD structured data pre-populated from your crawled metadata.",
    content: scriptSnippet,
  };
}

/**
 * Generates copy-pasteable GEO autofix artifacts (`llms.txt`, `robots.txt`, and `schema-org-faq.json`)
 * from the crawled site's actual metadata.
 */
export function generateAutofixes(context: AutofixContext): AutofixArtifact[] {
  return [
    buildLlmsTxtArtifact(context),
    buildRobotsTxtArtifact(context),
    buildJsonLdArtifact(context),
  ];
}
