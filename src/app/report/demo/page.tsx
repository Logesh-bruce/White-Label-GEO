import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type {
  AuditDiffSummary,
  AuditFinding,
  CategoryScoresJson,
  CrawlerStatusEntry,
} from "@/db/schema";
import {
  CategoryScoreGrid,
  OverallScoreGauge,
} from "@/components/ScoreGauge";
import { CrawlerMatrix } from "@/components/CrawlerMatrix";
import { PrintReportButton } from "@/components/PrintReportButton";
import { VerifyProofCard } from "@/components/VerifyProofCard";
import {
  DemoCodeSnippets,
  type DemoSnippet,
} from "@/components/DemoCodeSnippets";

export const metadata: Metadata = {
  title: "Sample White-Label GEO Pitch Report | acmerobotics.io",
  description:
    "Interactive sample white-label Generative Engine Optimization (GEO) client audit report generated for acmerobotics.io by Meridian Digital Group.",
};

const DEMO_AGENCY = {
  name: "Meridian Digital Group",
  accentColor: "#A8382B",
  ctaText: "Book a 15-Min GEO Walkthrough",
  ctaUrl: "/signup",
};

const DEMO_AUDIT = {
  domain: "acmerobotics.io",
  targetUrl: "https://acmerobotics.io",
  auditedDate: "2026-12-08",
  pagesScanned: 8,
  overallScore: 86,
};

const DEMO_DIFF: AuditDiffSummary = {
  previousScore: 48,
  newScore: 86,
  scoreDelta: 38,
  fixedBots: ["GPTBot", "ClaudeBot"],
  fixedSchemas: ["Organization", "FAQPage"],
  llmsTxtFixed: true,
  verifiedAt: "2026-12-08T14:30:00.000Z",
};

const DEMO_CATEGORY_SCORES: CategoryScoresJson = {
  aiCrawlerAccess: 24,
  llmDiscoveryStructure: 21,
  entitySchemaMarkup: 22,
  citabilityAnswerDensity: 19,
};

const DEMO_CRAWLERS: CrawlerStatusEntry[] = [
  { crawler: "GPTBot", allowed: true, rule: "Allow: / (explicitly permitted)" },
  { crawler: "ClaudeBot", allowed: true, rule: "Allow: / (explicitly permitted)" },
  { crawler: "PerplexityBot", allowed: true, rule: "Allow: / (explicitly permitted)" },
  { crawler: "OAI-SearchBot", allowed: true, rule: "Allow: / (explicitly permitted)" },
  { crawler: "Google-Extended", allowed: true, rule: "Default allow" },
  { crawler: "Applebot-Extended", allowed: true, rule: "Default allow" },
  { crawler: "CCBot", allowed: false, rule: "Disallow: / (training opt-out)" },
];

const DEMO_FINDINGS: AuditFinding[] = [
  {
    id: "crawler-gptbot-pass",
    category: "AI Crawler Access",
    severity: "pass",
    title: "Primary AI answer bots unblocked in robots.txt",
    description:
      "GPTBot, ClaudeBot, PerplexityBot, and OAI-SearchBot now have clean crawl access to marketing, product, and documentation pages.",
    recommendation:
      "Keep search-retrieval bots permitted during future CDN or WAF rule updates.",
  },
  {
    id: "llms-txt-pass",
    category: "LLM Discovery & Structure",
    severity: "pass",
    title: "/llms.txt index live and well-structured",
    description:
      "Root /llms.txt declares Acme Robotics' core product lines, warehouse automation specs, and canonical documentation URLs.",
  },
  {
    id: "schema-org-pass",
    category: "Entity & Schema Markup",
    severity: "pass",
    title: "Organization & FAQPage JSON-LD verified",
    description:
      "Homepage and product overview pages expose valid schema.org Organization and FAQPage structured data with matching sameAs entity links.",
  },
  {
    id: "citability-capsule-warning",
    category: "Citability & Answer Density",
    severity: "warning",
    title: "Two solution pages lack concise answer capsules",
    description:
      "/solutions/palletizing and /solutions/cold-storage open with narrative hero copy before stating throughput specs, ROI timeframes, or payload limits.",
    recommendation:
      "Add a 40–60 word direct summary block directly below each H1 with concrete metrics (picks/hour, payload kg, deployment timeline).",
  },
  {
    id: "comparison-tables-info",
    category: "Citability & Answer Density",
    severity: "info",
    title: "Add structured spec comparison tables for model selection",
    description:
      "AI engines heavily cite HTML tables when comparing autonomous mobile robots (AMRs). Adding model specs in semantic <table> markup boosts citation odds.",
    recommendation:
      "Convert the PDF spec sheet summary into an accessible HTML table on /products.",
  },
  {
    id: "ccbot-critical-note",
    category: "AI Crawler Access",
    severity: "critical",
    title: "CCBot blocked via wildcard rule (review compliance policy)",
    description:
      "While retrieval bots are allowed, Common Crawl (CCBot) remains disallowed at the root. This reduces long-term representation in open foundation datasets.",
    recommendation:
      "Confirm whether legal requires blocking CCBot; if not, permit /public/ and /docs/ paths to expand downstream model recall.",
  },
];

const DEMO_SNIPPETS: DemoSnippet[] = [
  {
    id: "llms-txt",
    filename: "/llms.txt",
    label: "LLM Discovery Index",
    description:
      "Guides ChatGPT, Claude, and Perplexity directly to Acme Robotics' authoritative pages.",
    content: `# Acme Robotics
> Autonomous mobile robots (AMRs) and vision-guided picking systems for modern warehouse fulfillment.

## Core Products
- [Atlas AMR Series](https://acmerobotics.io/products/atlas): 1,200 kg payload autonomous pallet movers with LiDAR navigation.
- [VisionPick Arm](https://acmerobotics.io/products/visionpick): 6-axis robotic picking cell rated for 1,100 picks/hour.

## Solutions & Specs
- [Cold-Storage Automation](https://acmerobotics.io/solutions/cold-storage): Operates down to -25°C with IP67-rated enclosures.
- [Palletizing](https://acmerobotics.io/solutions/palletizing): Automated end-of-line palletizing deployed in under 6 weeks.

## Company & Trust
- [Documentation](https://acmerobotics.io/docs)
- [Case Studies](https://acmerobotics.io/customers)
- [Contact Sales](https://acmerobotics.io/contact)`,
  },
  {
    id: "robots-txt",
    filename: "/robots.txt",
    label: "AI-Friendly Crawler Directives",
    description:
      "Explicitly permits AI answer and search bots while keeping private admin routes protected.",
    content: `User-agent: *
Allow: /
Disallow: /admin/
Disallow: /api/internal/

# Explicitly welcome AI search & retrieval crawlers
User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: https://acmerobotics.io/sitemap.xml`,
  },
  {
    id: "json-ld",
    filename: "schema-org-faq.json",
    label: "Organization + FAQPage JSON-LD",
    description:
      "Strengthens entity disambiguation and answer extraction inside generative search results.",
    content: `{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "name": "Acme Robotics",
      "url": "https://acmerobotics.io",
      "logo": "https://acmerobotics.io/logo.png",
      "sameAs": [
        "https://www.linkedin.com/company/acme-robotics",
        "https://github.com/acme-robotics"
      ]
    },
    {
      "@type": "FAQPage",
      "mainEntity": [
        {
          "@type": "Question",
          "name": "How fast can Acme Robotics deploy in an active warehouse?",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "Most Atlas AMR and VisionPick deployments go live in 4 to 6 weeks without modifying existing floor racking or Wi-Fi infrastructure."
          }
        }
      ]
    }
  ]
}`,
  },
];

function ReportFindingBadge({
  severity,
}: {
  severity: AuditFinding["severity"];
}) {
  if (severity === "critical") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-rose-100 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-rose-900 print:border-rose-300 print:bg-rose-50 print:text-rose-800">
        <ShieldAlert className="h-3 w-3" />
        Critical
      </span>
    );
  }
  if (severity === "warning") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-[#F7B928] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#111111] print:border-amber-300 print:bg-amber-50 print:text-amber-800">
        <AlertTriangle className="h-3 w-3" />
        Warning
      </span>
    );
  }
  if (severity === "pass") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-emerald-900 print:border-emerald-300 print:bg-emerald-50 print:text-emerald-800">
        <CheckCircle2 className="h-3 w-3" />
        Pass
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-sm border border-[#111111] bg-[#FAF0E8] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#111111] print:border-slate-300 print:bg-slate-100 print:text-slate-700">
      Info
    </span>
  );
}

export default function DemoReportPage() {
  const accentColor = DEMO_AGENCY.accentColor;

  return (
    <div className="print-sheet min-h-screen bg-[#FBF1EA] text-[#111111]">
      {/* Prominent Sample Report Conversion Banner (hidden when printing) */}
      <div className="no-print border-b-2 border-[#111111] bg-[#111111] text-[#FBF1EA]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="inline-flex items-center gap-1 rounded-sm bg-[#F7B928] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#111111]">
              <Sparkles className="h-3 w-3" />
              Live Demo
            </span>
            <span className="font-semibold text-[#FBF1EA]">
              Sample White-Label Agency Report — Create Your Own in 60 Seconds
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-xs font-medium text-[#FBF1EA]/80 underline underline-offset-4 hover:text-[#F7B928] transition-colors"
            >
              Back to Scanner
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#FBF1EA]/30 bg-[#A8382B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#8F2E23] transition-colors"
            >
              <span>Create Free Workspace</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Crisp Editorial Masthead */}
      <header
        className="print-card border-b border-[#111111] bg-white print:border-slate-300"
        style={{ borderTop: `4px solid ${accentColor}` }}
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#111111] text-sm font-bold text-white"
              style={{ backgroundColor: accentColor }}
            >
              M
            </span>
            <div>
              <div className="font-display text-lg font-bold tracking-tight text-[#111111] print-text-dark">
                {DEMO_AGENCY.name}
              </div>
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#555555] print-text-muted">
                Generative Engine Optimization (GEO) Brief
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <PrintReportButton />
            <Link
              href={DEMO_AGENCY.ctaUrl}
              className="no-print inline-flex items-center gap-1.5 rounded-md border border-[#111111] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: accentColor }}
            >
              <span>{DEMO_AGENCY.ctaText}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 print:space-y-6 print:py-4">
        {/* Clean Metadata Bar + Balanced 2-Column Executive Summary */}
        <section className="print-card overflow-hidden rounded-md border border-[#111111] bg-white print:border-slate-300">
          <div className="print-surface grid grid-cols-1 divide-y divide-[#111111] border-b border-[#111111] bg-[#FAF0E8] sm:grid-cols-3 sm:divide-x sm:divide-y-0 print:divide-slate-300 print:border-slate-300">
            <div className="px-5 py-3">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
                Target Domain
              </div>
              <div className="mt-0.5 font-mono text-xs font-bold text-[#111111] print-text-dark truncate">
                {DEMO_AUDIT.domain}
              </div>
            </div>
            <div className="px-5 py-3">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
                Audited Date
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[#111111] print-text-dark">
                {new Date(`${DEMO_AUDIT.auditedDate}T00:00:00Z`).toLocaleDateString()}
              </div>
            </div>
            <div className="px-5 py-3">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
                Pages Analyzed
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[#111111] print-text-dark">
                {DEMO_AUDIT.pagesScanned} priority pages
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12 md:items-center">
            <div className="space-y-2.5 md:col-span-8">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#A8382B] print:text-[#A8382B]">
                Executive Readiness Summary
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-[#111111] print-text-dark sm:text-4xl">
                {DEMO_AUDIT.domain}
              </h1>
              <p className="font-mono text-xs text-[#555555] print-text-muted break-all">
                {DEMO_AUDIT.targetUrl}
              </p>
              <p className="pt-1 text-xs leading-relaxed text-[#333333] print-text-dark">
                Diagnostic assessment of AI crawler accessibility, structured
                entity schema, answer-capsule clarity, and citation readiness
                across leading generative search engines.
              </p>
            </div>
            <div className="print-surface flex justify-center rounded-md border border-[#111111] bg-[#FAF0E8] p-4 md:col-span-4 print:border-slate-300">
              <OverallScoreGauge
                score={DEMO_AUDIT.overallScore}
                accentColor={accentColor}
              />
            </div>
          </div>
        </section>

        {/* Verified Before -> After Proof */}
        <VerifyProofCard diff={DEMO_DIFF} />

        {/* 4 Category Scores */}
        <section className="space-y-3 print:break-inside-avoid">
          <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
            AI Search Readiness Pillars (0–25 each)
          </h2>
          <CategoryScoreGrid scores={DEMO_CATEGORY_SCORES} />
        </section>

        {/* Crawler Matrix */}
        <section className="space-y-3 print:break-inside-avoid">
          <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
            AI Crawler Access Matrix
          </h2>
          <CrawlerMatrix crawlers={DEMO_CRAWLERS} />
        </section>

        {/* Detailed Technical Findings */}
        <section className="space-y-3">
          <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
            Detailed Technical Findings{" "}
            <span className="font-mono tabular-nums text-[#111111]">
              ({DEMO_FINDINGS.length})
            </span>
          </h2>
          <div className="space-y-3">
            {DEMO_FINDINGS.map((finding) => (
              <div
                key={finding.id}
                className="print-card rounded-md border border-[#111111] bg-white p-4 print:border-slate-300"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <ReportFindingBadge severity={finding.severity} />
                    <span className="text-sm font-bold text-[#111111] print-text-dark">
                      {finding.title}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#555555] print-text-muted">
                    {finding.category}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#333333] print-text-dark">
                  {finding.description}
                </p>
                {finding.recommendation && (
                  <p className="mt-2 text-xs text-[#555555] print-text-muted">
                    <span className="font-bold text-[#111111] print-text-dark">
                      Recommendation:{" "}
                    </span>
                    {finding.recommendation}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Auto-Fix Preview Section */}
        <section className="space-y-3 print:break-inside-avoid">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
              Copy-Paste Auto-Fix Preview
            </h2>
            <span className="font-mono text-[11px] text-[#555555] print-text-muted">
              Generated automatically for {DEMO_AUDIT.domain}
            </span>
          </div>
          <DemoCodeSnippets snippets={DEMO_SNIPPETS} />
        </section>

        {/* White-Label Agency CTA Footer */}
        <footer className="print-card rounded-md border border-[#111111] bg-white p-6 text-center print:border-slate-300">
          <p className="font-display text-lg font-bold text-[#111111] print-text-dark">
            Ready to improve {DEMO_AUDIT.domain}&apos;s AI search visibility?
          </p>
          <p className="mt-1 text-xs text-[#555555] print-text-muted">
            Delivered under {DEMO_AGENCY.name}&apos;s custom brand, colors, and CTA.
          </p>
          <Link
            href={DEMO_AGENCY.ctaUrl}
            className="no-print mt-4 inline-flex items-center gap-1.5 rounded-md border border-[#111111] px-5 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: accentColor }}
          >
            <span>{DEMO_AGENCY.ctaText}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <p className="hidden print:block mt-2 font-mono text-xs text-slate-600">
            {DEMO_AGENCY.name} — {DEMO_AGENCY.ctaText}
          </p>
        </footer>
      </main>
    </div>
  );
}
