import * as cheerio from "cheerio";
import type {
  AuditFinding,
  AutofixArtifact,
  CategoryScoresJson,
  CrawlerStatusEntry,
} from "@/db/schema";
import { generateAutofixes, type AutofixPageLink, type AutofixQuestionItem } from "./autofix";
import { safeFetch, validateTargetUrl } from "./ssrf";

export interface GeoAuditResult {
  targetUrl: string;
  domain: string;
  overallScore: number;
  pagesScanned: number;
  categoryScores: CategoryScoresJson;
  crawlerStatus: CrawlerStatusEntry[];
  findings: AuditFinding[];
  autofix: AutofixArtifact[];
}

const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
  "CCBot",
] as const;

const PRIORITY_PATH_KEYWORDS = [
  "/about",
  "/pricing",
  "/faq",
  "/docs",
  "/blog",
  "/products",
  "/services",
  "/contact",
];

const ASSET_EXTENSION_RE =
  /\.(?:pdf|jpg|jpeg|png|gif|webp|svg|ico|css|js|mjs|json|xml|zip|tar|gz|mp4|mp3|woff2?|ttf|eot)$/i;

const AUTHORITATIVE_DOMAINS = [
  "linkedin.com",
  "wikipedia.org",
  "wikidata.org",
  "github.com",
  "x.com",
  "twitter.com",
  "crunchbase.com",
  "youtube.com",
  "facebook.com",
  "instagram.com",
];

const QUESTION_HEADING_RE =
  /(?:\?$|^(?:what|how|why|when|where|who|can|does|is|are)\b)/i;

interface RobotsRule {
  type: "allow" | "disallow";
  path: string;
}

interface RobotsGroup {
  agents: string[];
  rules: RobotsRule[];
}

/**
 * Parses robots.txt into User-agent groups with Allow/Disallow rules.
 */
function parseRobotsTxt(raw: string): RobotsGroup[] {
  const groups: RobotsGroup[] = [];
  let currentAgents: string[] = [];
  let currentRules: RobotsRule[] = [];
  let seenRuleInGroup = false;

  const flush = () => {
    if (currentAgents.length > 0) {
      groups.push({ agents: currentAgents, rules: currentRules });
    }
    currentAgents = [];
    currentRules = [];
    seenRuleInGroup = false;
  };

  for (const rawLine of raw.split(/\r?\n/)) {
    const commentIdx = rawLine.indexOf("#");
    const line = (commentIdx === -1 ? rawLine : rawLine.slice(0, commentIdx)).trim();
    if (!line) {
      if (seenRuleInGroup) flush();
      continue;
    }

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;

    const directive = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (directive === "user-agent") {
      if (seenRuleInGroup) {
        flush();
      }
      if (value) {
        currentAgents.push(value.toLowerCase());
      }
    } else if (directive === "allow") {
      seenRuleInGroup = true;
      currentRules.push({ type: "allow", path: value });
    } else if (directive === "disallow") {
      seenRuleInGroup = true;
      currentRules.push({ type: "disallow", path: value });
    }
  }
  flush();

  return groups;
}

function matchesRobotsPattern(targetPath: string, pattern: string): boolean {
  if (!pattern || pattern.length > 512) return false;
  // Collapse consecutive wildcards to prevent catastrophic regex backtracking (ReDoS).
  const normalizedPattern = pattern.replace(/\*+/g, "*");
  // Convert robots.txt wildcard (*) and end-of-URL ($) into a RegExp
  const escaped = normalizedPattern
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  const endsWithDollar = normalizedPattern.endsWith("$");
  const regexStr = endsWithDollar
    ? `^${escaped.slice(0, -2)}$`
    : `^${escaped}`;
  try {
    return new RegExp(regexStr).test(targetPath);
  } catch {
    return targetPath.startsWith(normalizedPattern);
  }
}

/**
 * Evaluates whether a specific crawler is allowed to access `/` according to
 * RFC 9309 robots.txt precedence (specific agent group overrides `*`, longest match wins).
 */
function evaluateCrawlerAccess(
  groups: RobotsGroup[] | null,
  crawlerName: string
): CrawlerStatusEntry {
  if (!groups) {
    return {
      crawler: crawlerName,
      allowed: true,
      rule: "No robots.txt (allowed by default)",
    };
  }

  const targetLower = crawlerName.toLowerCase();
  const specificGroups = groups.filter((g) => g.agents.includes(targetLower));
  const applicableGroups =
    specificGroups.length > 0
      ? specificGroups
      : groups.filter((g) => g.agents.includes("*"));

  if (applicableGroups.length === 0) {
    return {
      crawler: crawlerName,
      allowed: true,
      rule: "No matching User-agent group (allowed)",
    };
  }

  const allRules = applicableGroups.flatMap((g) => g.rules);
  let bestRule: RobotsRule | null = null;
  let bestLen = -1;

  for (const rule of allRules) {
    // Empty Disallow: means allow all
    if (rule.type === "disallow" && rule.path === "") {
      continue;
    }
    if (matchesRobotsPattern("/", rule.path)) {
      const len = rule.path.length;
      if (len > bestLen || (len === bestLen && rule.type === "allow")) {
        bestLen = len;
        bestRule = rule;
      }
    }
  }

  if (!bestRule) {
    return {
      crawler: crawlerName,
      allowed: true,
      rule:
        specificGroups.length > 0
          ? `User-agent: ${crawlerName} (allowed)`
          : "User-agent: * (allowed)",
    };
  }

  return {
    crawler: crawlerName,
    allowed: bestRule.type === "allow",
    rule: `${bestRule.type === "allow" ? "Allow" : "Disallow"}: ${bestRule.path}`,
  };
}

function isAuthoritativeUrl(href: string): boolean {
  try {
    const parsed = new URL(href);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    return AUTHORITATIVE_DOMAINS.some(
      (d) => host === d || host.endsWith(`.${d}`)
    );
  } catch {
    return false;
  }
}

function normalizeUrlForDedup(urlStr: string): string {
  try {
    const u = new URL(urlStr);
    u.hash = "";
    const pathname = u.pathname.replace(/\/+$/, "") || "/";
    return `${u.origin}${pathname}${u.search}`;
  } catch {
    return urlStr;
  }
}

function extractSitemapUrls(xmlBody: string, origin: string): string[] {
  const $ = cheerio.load(xmlBody, { xmlMode: true });
  const urls: string[] = [];
  $("url > loc, loc").each((_, el) => {
    const loc = $(el).text().trim();
    if (!loc) return;
    try {
      const parsed = new URL(loc);
      if (
        parsed.origin === origin &&
        !ASSET_EXTENSION_RE.test(parsed.pathname)
      ) {
        urls.push(parsed.toString());
      }
    } catch {
      // Ignore malformed loc
    }
  });
  return urls;
}

function extractInternalLinksFromHtml(
  $: cheerio.CheerioAPI,
  baseUrl: string,
  origin: string
): AutofixPageLink[] {
  const links: AutofixPageLink[] = [];
  const seen = new Set<string>();

  $("a[href]").each((_, el) => {
    const href = $(el).attr("href")?.trim();
    if (
      !href ||
      href.startsWith("#") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:") ||
      href.startsWith("javascript:")
    ) {
      return;
    }
    try {
      const resolved = new URL(href, baseUrl);
      if (resolved.origin !== origin) return;
      if (ASSET_EXTENSION_RE.test(resolved.pathname)) return;
      resolved.hash = "";
      const normalized = normalizeUrlForDedup(resolved.toString());
      if (seen.has(normalized)) return;
      seen.add(normalized);

      const linkText = $(el).text().replace(/\s+/g, " ").trim();
      links.push({
        url: resolved.toString(),
        title: linkText || resolved.pathname,
      });
    } catch {
      // Ignore invalid href
    }
  });

  return links;
}

function prioritizeInternalUrls(
  candidates: string[],
  homepageNormalized: string,
  maxCount: number
): string[] {
  const unique = new Map<string, string>();
  for (const c of candidates) {
    const norm = normalizeUrlForDedup(c);
    if (norm === homepageNormalized) continue;
    if (!unique.has(norm)) {
      unique.set(norm, c);
    }
  }

  const scored = Array.from(unique.entries()).map(([norm, url]) => {
    let pathname = "/";
    try {
      pathname = new URL(url).pathname.toLowerCase();
    } catch {
      // keep default
    }
    const priorityIdx = PRIORITY_PATH_KEYWORDS.findIndex((kw) =>
      pathname.startsWith(kw) || pathname.includes(`${kw}/`)
    );
    const depth = pathname.split("/").filter(Boolean).length;
    return {
      url,
      norm,
      priority: priorityIdx === -1 ? 999 : priorityIdx,
      depth,
    };
  });

  scored.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.depth !== b.depth) return a.depth - b.depth;
    return a.url.length - b.url.length;
  });

  return scored.slice(0, maxCount).map((s) => s.url);
}

interface ParsedJsonLdSummary {
  types: Set<string>;
  orgName: string | null;
  sameAs: string[];
  malformedCount: number;
}

function collectJsonLdNodes(
  node: unknown,
  types: Set<string>,
  sameAs: Set<string>,
  orgNames: string[]
) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectJsonLdNodes(item, types, sameAs, orgNames);
    }
    return;
  }

  const record = node as Record<string, unknown>;
  const rawType = record["@type"];
  const nodeTypes: string[] = [];
  if (typeof rawType === "string") {
    nodeTypes.push(rawType);
  } else if (Array.isArray(rawType)) {
    for (const t of rawType) {
      if (typeof t === "string") nodeTypes.push(t);
    }
  }

  for (const t of nodeTypes) {
    types.add(t);
  }

  if (
    nodeTypes.some((t) =>
      ["Organization", "Corporation", "LocalBusiness", "WebSite"].includes(t)
    ) &&
    typeof record.name === "string" &&
    record.name.trim()
  ) {
    orgNames.push(record.name.trim());
  }

  if (typeof record.sameAs === "string" && record.sameAs.trim()) {
    sameAs.add(record.sameAs.trim());
  } else if (Array.isArray(record.sameAs)) {
    for (const s of record.sameAs) {
      if (typeof s === "string" && s.trim()) {
        sameAs.add(s.trim());
      }
    }
  }

  if (Array.isArray(record["@graph"])) {
    collectJsonLdNodes(record["@graph"], types, sameAs, orgNames);
  }
}

function extractJsonLdFromPages(pages: Array<{ $: cheerio.CheerioAPI }>): ParsedJsonLdSummary {
  const types = new Set<string>();
  const sameAs = new Set<string>();
  const orgNames: string[] = [];
  let malformedCount = 0;

  for (const page of pages) {
    page.$('script[type="application/ld+json"]').each((_, el) => {
      const raw = page.$(el).html()?.trim();
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as unknown;
        collectJsonLdNodes(parsed, types, sameAs, orgNames);
      } catch {
        malformedCount += 1;
      }
    });
  }

  return {
    types,
    orgName: orgNames[0] ?? null,
    sameAs: Array.from(sameAs),
    malformedCount,
  };
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/**
 * Runs a complete deterministic GEO audit on the target URL.
 */
export async function runGeoAudit(rawUrl: string): Promise<GeoAuditResult> {
  const validatedUrl = await validateTargetUrl(rawUrl);
  const origin = validatedUrl.origin;
  const domain = validatedUrl.hostname.toLowerCase();

  const robotsUrl = `${origin}/robots.txt`;
  const llmsUrl = `${origin}/llms.txt`;
  const sitemapUrl = `${origin}/sitemap.xml`;

  // Fetch homepage + discovery files concurrently
  const [homepageRes, robotsRes, llmsRes, sitemapRes] = await Promise.allSettled([
    safeFetch(validatedUrl.toString(), { timeoutMs: 7000 }),
    safeFetch(robotsUrl, { timeoutMs: 4000 }),
    safeFetch(llmsUrl, { timeoutMs: 4000 }),
    safeFetch(sitemapUrl, { timeoutMs: 4000 }),
  ]);

  if (homepageRes.status === "rejected") {
    throw homepageRes.reason;
  }

  const homepage = homepageRes.value;
  if (homepage.status >= 400) {
    throw new Error(
      `Target URL returned HTTP ${homepage.status} (${homepage.url})`
    );
  }

  const homeCt = homepage.contentType.toLowerCase();
  if (
    homeCt &&
    !homeCt.includes("html") &&
    !homeCt.includes("xhtml") &&
    !homeCt.includes("text/plain")
  ) {
    throw new Error(
      `Target URL returned unsupported content type "${homepage.contentType}"`
    );
  }

  const finalOrigin = new URL(homepage.url).origin;
  const finalDomain = new URL(homepage.url).hostname.toLowerCase();
  const homepageNormalized = normalizeUrlForDedup(homepage.url);

  const $home = cheerio.load(homepage.body);
  const homeInternalLinks = extractInternalLinksFromHtml(
    $home,
    homepage.url,
    finalOrigin
  );

  const sitemapCandidates =
    sitemapRes.status === "fulfilled" &&
    sitemapRes.value.status >= 200 &&
    sitemapRes.value.status < 300 &&
    sitemapRes.value.body.includes("<loc")
      ? extractSitemapUrls(sitemapRes.value.body, finalOrigin)
      : [];

  const candidateUrls = [
    ...sitemapCandidates,
    ...homeInternalLinks.map((l) => l.url),
  ];

  const internalUrlsToCrawl = prioritizeInternalUrls(
    candidateUrls,
    homepageNormalized,
    7
  );

  const internalResults = await Promise.allSettled(
    internalUrlsToCrawl.map((u) => safeFetch(u, { timeoutMs: 5000 }))
  );

  const crawledPages: Array<{
    url: string;
    html: string;
    $: cheerio.CheerioAPI;
    title: string;
  }> = [
    {
      url: homepage.url,
      html: homepage.body,
      $: $home,
      title: $home("title").first().text().trim() || finalDomain,
    },
  ];

  for (const res of internalResults) {
    if (res.status !== "fulfilled") continue;
    const page = res.value;
    if (page.status < 200 || page.status >= 300) continue;
    const ct = page.contentType.toLowerCase();
    if (ct && !ct.includes("html") && !ct.includes("xhtml")) continue;
    const $page = cheerio.load(page.body);
    crawledPages.push({
      url: page.url,
      html: page.body,
      $: $page,
      title: $page("title").first().text().trim() || new URL(page.url).pathname,
    });
  }

  const findings: AuditFinding[] = [];

  // =========================================================================
  // 1. AI Crawler Access (0–25)
  // =========================================================================
  const hasRobotsTxt =
    robotsRes.status === "fulfilled" &&
    robotsRes.value.status >= 200 &&
    robotsRes.value.status < 300 &&
    robotsRes.value.body.trim().length > 0 &&
    !robotsRes.value.contentType.toLowerCase().includes("text/html");

  const rawRobotsTxt = hasRobotsTxt ? robotsRes.value.body : null;
  const parsedRobots = rawRobotsTxt ? parseRobotsTxt(rawRobotsTxt) : null;

  const crawlerStatus: CrawlerStatusEntry[] = AI_CRAWLERS.map((bot) =>
    evaluateCrawlerAccess(parsedRobots, bot)
  );

  const allowedBots = crawlerStatus.filter((c) => c.allowed).length;
  const blockedBots = crawlerStatus.filter((c) => !c.allowed).map((c) => c.crawler);
  const aiCrawlerAccessScore = Math.round((allowedBots / AI_CRAWLERS.length) * 25);

  if (!hasRobotsTxt) {
    findings.push({
      id: "robots-missing",
      category: "aiCrawlerAccess",
      severity: "info",
      title: "No robots.txt detected",
      description:
        "No valid /robots.txt was found. AI crawlers are allowed by default, but an explicit robots.txt with Sitemap improves crawl clarity.",
      url: `${finalOrigin}/robots.txt`,
      recommendation:
        "Publish the generated robots.txt artifact to explicitly allow AI search crawlers and point to your XML sitemap.",
    });
  } else if (blockedBots.length > 0) {
    findings.push({
      id: "robots-ai-blocked",
      category: "aiCrawlerAccess",
      severity: blockedBots.length >= 3 ? "critical" : "warning",
      title: `${blockedBots.length} AI crawler(s) blocked in robots.txt`,
      description: `Blocked crawlers: ${blockedBots.join(", ")}. Blocking these bots prevents your content from being indexed by major LLM answer engines.`,
      url: `${finalOrigin}/robots.txt`,
      recommendation:
        "Update robots.txt to Allow: / for GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended, and CCBot.",
    });
  } else {
    findings.push({
      id: "robots-ai-allowed",
      category: "aiCrawlerAccess",
      severity: "pass",
      title: "All 6 major AI crawlers are allowed",
      description:
        "GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended, and CCBot can access your site.",
      url: `${finalOrigin}/robots.txt`,
    });
  }

  // =========================================================================
  // 2. LLM Discovery & Structure (0–25)
  // =========================================================================
  const llmsOk =
    llmsRes.status === "fulfilled" &&
    llmsRes.value.status >= 200 &&
    llmsRes.value.status < 300 &&
    llmsRes.value.body.trim().length > 0 &&
    !llmsRes.value.contentType.toLowerCase().includes("text/html");

  const llmsBody = llmsOk ? llmsRes.value.body : "";
  const llmsHasHeading = /^#\s+.+/m.test(llmsBody);
  const llmsHasLinks = /\[[^\]]+\]\([^)]+\)/.test(llmsBody);

  let llmsScore = 0;
  if (llmsOk) {
    llmsScore += 4;
    if (llmsHasHeading) llmsScore += 3;
    if (llmsHasLinks) llmsScore += 3;
    findings.push({
      id: "llms-txt-present",
      category: "llmDiscoveryStructure",
      severity: llmsHasHeading && llmsHasLinks ? "pass" : "info",
      title:
        llmsHasHeading && llmsHasLinks
          ? "/llms.txt is present and well-structured"
          : "/llms.txt is present but could be richer",
      description:
        llmsHasHeading && llmsHasLinks
          ? "Found /llms.txt with Markdown headings and curated page links."
          : "Found /llms.txt, but it is missing Markdown headings or structured links.",
      url: `${finalOrigin}/llms.txt`,
      recommendation:
        llmsHasHeading && llmsHasLinks
          ? undefined
          : "Include a # Site Title heading and ## Key Pages with Markdown links.",
    });
  } else {
    findings.push({
      id: "llms-txt-missing",
      category: "llmDiscoveryStructure",
      severity: "warning",
      title: "Missing /llms.txt discovery file",
      description:
        "No /llms.txt file was found at the domain root. LLMs and AI agents use /llms.txt as a curated map of your authoritative pages.",
      url: `${finalOrigin}/llms.txt`,
      recommendation:
        "Deploy the generated llms.txt artifact to your site root (/llms.txt).",
    });
  }

  const homeH1 = $home("h1").first().text().replace(/\s+/g, " ").trim();
  const hasH1 = homeH1.length > 0;
  const hasSemanticLandmark = crawledPages.some(
    (p) => p.$("main").length > 0 || p.$("article").length > 0
  );
  const hasSubheadings = crawledPages.some(
    (p) => p.$("h2").length > 0 || p.$("h3").length > 0
  );

  let semanticScore = 0;
  if (hasH1) semanticScore += 3;
  if (hasSemanticLandmark) semanticScore += 3;
  if (hasSubheadings) semanticScore += 2;

  if (!hasH1 || !hasSemanticLandmark) {
    findings.push({
      id: "semantic-html-gaps",
      category: "llmDiscoveryStructure",
      severity: "warning",
      title: "Semantic HTML structure gaps detected",
      description: `Missing ${!hasH1 ? "<h1> on homepage" : ""}${
        !hasH1 && !hasSemanticLandmark ? " and " : ""
      }${!hasSemanticLandmark ? "<main>/<article> landmarks" : ""}.`,
      url: homepage.url,
      recommendation:
        "Use a single descriptive <h1> and wrap primary content in <main> or <article> elements.",
    });
  } else {
    findings.push({
      id: "semantic-html-good",
      category: "llmDiscoveryStructure",
      severity: "pass",
      title: "Semantic HTML landmarks and headings detected",
      description: "Homepage includes an <h1> and semantic <main>/<article> landmarks.",
      url: homepage.url,
    });
  }

  const metaDescription =
    $home('meta[name="description"]').attr("content")?.trim() ||
    $home('meta[property="og:description"]').attr("content")?.trim() ||
    "";
  const metaScore = metaDescription.length >= 20 ? 3 : 0;

  if (metaScore === 0) {
    findings.push({
      id: "meta-description-missing",
      category: "llmDiscoveryStructure",
      severity: "warning",
      title: "Missing or too-short meta description",
      description:
        "Homepage lacks a descriptive <meta name=\"description\"> tag (>= 20 chars).",
      url: homepage.url,
      recommendation:
        "Add a concise 120–160 character <meta name=\"description\"> summarizing your core offering.",
    });
  }

  // Text-to-script ratio on homepage
  let scriptChars = 0;
  $home("script").each((_, el) => {
    scriptChars += ($home(el).html() || "").length;
  });
  const $homeClone = cheerio.load(homepage.body);
  $homeClone("script, style, noscript, svg").remove();
  const visibleTextLength = $homeClone("body")
    .text()
    .replace(/\s+/g, " ")
    .trim().length;

  let textRatioScore = 0;
  if (
    visibleTextLength >= 300 &&
    (scriptChars === 0 || visibleTextLength / scriptChars >= 0.25)
  ) {
    textRatioScore = 4;
  } else if (visibleTextLength >= 150) {
    textRatioScore = 2;
    findings.push({
      id: "thin-text-ratio",
      category: "llmDiscoveryStructure",
      severity: "info",
      title: "Low visible text-to-script ratio",
      description: `Homepage has ${visibleTextLength} visible text characters vs ${scriptChars} script characters.`,
      url: homepage.url,
      recommendation:
        "Server-render core copy so AI crawlers that do not execute JavaScript can read full page content.",
    });
  } else {
    findings.push({
      id: "js-only-shell",
      category: "llmDiscoveryStructure",
      severity: "critical",
      title: "Thin or JS-rendered page shell detected",
      description: `Only ${visibleTextLength} characters of visible HTML text were found on the homepage. Non-JS AI crawlers may see an empty page.`,
      url: homepage.url,
      recommendation:
        "Enable SSR/SSG for primary content instead of relying on client-side JavaScript hydration alone.",
    });
  }

  const llmDiscoveryStructureScore = Math.min(
    25,
    llmsScore + semanticScore + metaScore + textRatioScore
  );

  // =========================================================================
  // 3. Entity & Schema Markup (0–25)
  // =========================================================================
  const jsonLd = extractJsonLdFromPages(crawledPages);
  const htmlSameAs = new Set<string>();
  for (const page of crawledPages) {
    page.$("a[href]").each((_, el) => {
      const href = page.$(el).attr("href")?.trim();
      if (href && isAuthoritativeUrl(href)) {
        htmlSameAs.add(href);
      }
    });
  }

  const hasOrgSchema =
    jsonLd.types.has("Organization") ||
    jsonLd.types.has("Corporation") ||
    jsonLd.types.has("LocalBusiness");
  const hasWebSiteSchema =
    jsonLd.types.has("WebSite") || jsonLd.types.has("WebPage");
  const hasFaqSchema = jsonLd.types.has("FAQPage");
  const hasContentSchema =
    jsonLd.types.has("Product") ||
    jsonLd.types.has("Article") ||
    jsonLd.types.has("BlogPosting") ||
    jsonLd.types.has("NewsArticle") ||
    jsonLd.types.has("Service") ||
    jsonLd.types.has("SoftwareApplication");

  const authJsonLdSameAs = jsonLd.sameAs.filter(isAuthoritativeUrl);
  let schemaScore = 0;
  if (hasOrgSchema) schemaScore += 6;
  if (hasWebSiteSchema) schemaScore += 4;
  if (hasFaqSchema) schemaScore += 5;
  if (hasContentSchema) schemaScore += 4;

  if (authJsonLdSameAs.length >= 2) {
    schemaScore += 6;
  } else if (authJsonLdSameAs.length === 1) {
    schemaScore += 4;
  } else if (htmlSameAs.size > 0) {
    schemaScore += 2;
  }

  const entitySchemaMarkupScore = Math.min(25, schemaScore);

  if (jsonLd.malformedCount > 0) {
    findings.push({
      id: "jsonld-malformed",
      category: "entitySchemaMarkup",
      severity: "warning",
      title: `Malformed JSON-LD block(s) detected (${jsonLd.malformedCount})`,
      description:
        "One or more <script type=\"application/ld+json\"> blocks failed JSON parsing.",
      recommendation:
        "Validate all JSON-LD blocks using Schema.org validator and fix syntax errors.",
    });
  }

  if (jsonLd.types.size === 0) {
    findings.push({
      id: "jsonld-missing",
      category: "entitySchemaMarkup",
      severity: "critical",
      title: "No Schema.org JSON-LD structured data found",
      description:
        "None of the scanned pages contained valid <script type=\"application/ld+json\"> markup.",
      url: homepage.url,
      recommendation:
        "Add the generated Organization + FAQPage JSON-LD snippet to your homepage <head>.",
    });
  } else {
    const missingTypes: string[] = [];
    if (!hasOrgSchema) missingTypes.push("Organization");
    if (!hasFaqSchema) missingTypes.push("FAQPage");
    if (authJsonLdSameAs.length === 0) missingTypes.push("sameAs links");

    if (missingTypes.length > 0) {
      findings.push({
        id: "jsonld-incomplete",
        category: "entitySchemaMarkup",
        severity: "info",
        title: `JSON-LD found, missing ${missingTypes.join(", ")}`,
        description: `Detected schema types: ${Array.from(jsonLd.types).join(", ")}.`,
        recommendation:
          "Enrich your JSON-LD with Organization, FAQPage, and authoritative sameAs URLs (LinkedIn, Wikipedia, GitHub).",
      });
    } else {
      findings.push({
        id: "jsonld-complete",
        category: "entitySchemaMarkup",
        severity: "pass",
        title: "Strong Entity & Schema.org JSON-LD coverage",
        description: `Detected ${Array.from(jsonLd.types).join(", ")} with ${authJsonLdSameAs.length} authoritative sameAs link(s).`,
      });
    }
  }

  // =========================================================================
  // 4. Citability & Answer Density (0–25)
  // =========================================================================
  let directAnswer40to60Count = 0;
  let nearDirectAnswerCount = 0;
  let passage130to170Count = 0;
  let nearPassageCount = 0;
  let totalWords = 0;
  let statMatchesCount = 0;
  const externalCitations = new Set<string>();
  const questionHeadings: AutofixQuestionItem[] = [];

  for (const page of crawledPages) {
    const $clean = cheerio.load(page.html);
    $clean("script, style, noscript, svg").remove();

    // External citations
    $clean("a[href]").each((_, el) => {
      const href = $clean(el).attr("href")?.trim();
      if (!href) return;
      try {
        const resolved = new URL(href, page.url);
        if (
          (resolved.protocol === "http:" || resolved.protocol === "https:") &&
          resolved.origin !== finalOrigin
        ) {
          externalCitations.add(resolved.origin + resolved.pathname);
        }
      } catch {
        // Ignore invalid href
      }
    });

    // Question headings & following answer paragraphs
    $clean("h1, h2, h3, h4").each((_, el) => {
      const headingText = $clean(el).text().replace(/\s+/g, " ").trim();
      if (!headingText || !QUESTION_HEADING_RE.test(headingText)) return;

      const nextP = $clean(el).nextAll("p").first().text().replace(/\s+/g, " ").trim();
      const words = countWords(nextP);
      if (words >= 40 && words <= 60) {
        directAnswer40to60Count += 1;
      } else if (words >= 25 && words <= 80) {
        nearDirectAnswerCount += 1;
      }

      if (questionHeadings.length < 6) {
        questionHeadings.push({
          question: headingText,
          answer: nextP || undefined,
        });
      }
    });

    // Self-contained passages (130–170 words) & numeric/stat density
    $clean("p, li, section > div").each((_, el) => {
      // Avoid double-counting container divs with nested paragraphs
      if (el.tagName === "div" && $clean(el).find("p").length > 0) return;
      const text = $clean(el).text().replace(/\s+/g, " ").trim();
      const wc = countWords(text);
      if (wc >= 130 && wc <= 170) {
        passage130to170Count += 1;
      } else if (wc >= 100 && wc <= 200) {
        nearPassageCount += 1;
      }
    });

    const bodyText = $clean("body").text().replace(/\s+/g, " ").trim();
    totalWords += countWords(bodyText);
    const matches = bodyText.match(
      /(?:\$\d[\d,.]*|\d+(?:\.\d+)?%|\b(?:19|20)\d{2}\b|\b\d+(?:,\d{3})+\b|\b\d+(?:\.\d+)?[xXkKmMbB]\b)/g
    );
    if (matches) {
      statMatchesCount += matches.length;
    }
  }

  let qaScore = 0;
  if (directAnswer40to60Count >= 3) qaScore = 7;
  else if (directAnswer40to60Count >= 1) qaScore = 4;
  else if (nearDirectAnswerCount >= 1) qaScore = 2;

  let passageScore = 0;
  if (passage130to170Count >= 2) passageScore = 6;
  else if (passage130to170Count >= 1) passageScore = 3;
  else if (nearPassageCount >= 1) passageScore = 2;

  const statsPer1k = (statMatchesCount / Math.max(totalWords, 1)) * 1000;
  let statsScore = 0;
  if (statsPer1k >= 15) statsScore = 6;
  else if (statsPer1k >= 8) statsScore = 4;
  else if (statsPer1k >= 3) statsScore = 2;

  let citationScore = 0;
  if (externalCitations.size >= 5) citationScore = 6;
  else if (externalCitations.size >= 2) citationScore = 4;
  else if (externalCitations.size >= 1) citationScore = 2;

  const citabilityAnswerDensityScore = Math.min(
    25,
    qaScore + passageScore + statsScore + citationScore
  );

  if (directAnswer40to60Count === 0) {
    findings.push({
      id: "citability-qa-missing",
      category: "citabilityAnswerDensity",
      severity: "warning",
      title: "No 40–60 word direct-answer QA blocks detected",
      description:
        "AI answer engines preferentially cite concise 40–60 word paragraphs immediately following question-phrased headings.",
      recommendation:
        "Add H2/H3 question headings (e.g., 'What is ...?') followed by a 40–60 word direct answer.",
    });
  } else {
    findings.push({
      id: "citability-qa-present",
      category: "citabilityAnswerDensity",
      severity: "pass",
      title: `${directAnswer40to60Count} direct-answer QA block(s) detected`,
      description:
        "Found concise 40–60 word answer paragraphs under question headings.",
    });
  }

  if (statsPer1k < 8) {
    findings.push({
      id: "citability-low-stats",
      category: "citabilityAnswerDensity",
      severity: "info",
      title: "Low quantitative/statistical density",
      description: `Detected ${statsPer1k.toFixed(1)} numeric data points per 1,000 words across scanned pages.`,
      recommendation:
        "Incorporate concrete benchmarks, percentages, pricing figures, or years to increase LLM citation likelihood.",
    });
  }

  // =========================================================================
  // Totals & Autofix Generation
  // =========================================================================
  const categoryScores: CategoryScoresJson = {
    aiCrawlerAccess: aiCrawlerAccessScore,
    llmDiscoveryStructure: llmDiscoveryStructureScore,
    entitySchemaMarkup: entitySchemaMarkupScore,
    citabilityAnswerDensity: citabilityAnswerDensityScore,
  };

  const overallScore = Math.max(
    0,
    Math.min(
      100,
      aiCrawlerAccessScore +
        llmDiscoveryStructureScore +
        entitySchemaMarkupScore +
        citabilityAnswerDensityScore
    )
  );

  const siteTitle = $home("title").first().text().replace(/\s+/g, " ").trim();
  const ogSiteName =
    $home('meta[property="og:site_name"]').attr("content")?.trim() || "";
  const orgName = jsonLd.orgName || ogSiteName || siteTitle || finalDomain;

  const combinedSameAs = Array.from(
    new Set([...jsonLd.sameAs, ...Array.from(htmlSameAs)])
  ).filter(isAuthoritativeUrl);

  const discoveredPageLinks: AutofixPageLink[] = crawledPages.map((p) => ({
    url: p.url,
    title: p.title,
  }));
  for (const link of homeInternalLinks) {
    if (discoveredPageLinks.length >= 12) break;
    if (!discoveredPageLinks.some((d) => d.url === link.url)) {
      discoveredPageLinks.push(link);
    }
  }

  const autofix = generateAutofixes({
    targetUrl: homepage.url,
    origin: finalOrigin,
    domain: finalDomain,
    title: siteTitle,
    description: metaDescription,
    h1: homeH1,
    orgName,
    sameAs: combinedSameAs,
    internalLinks: discoveredPageLinks,
    questionHeadings,
    rawRobotsTxt,
    hasLlmsTxt: llmsOk,
    sitemapUrl: `${finalOrigin}/sitemap.xml`,
  });

  return {
    targetUrl: homepage.url,
    domain: finalDomain || domain,
    overallScore,
    pagesScanned: crawledPages.length,
    categoryScores,
    crawlerStatus,
    findings,
    autofix,
  };
}
