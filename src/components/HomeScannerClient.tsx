"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCode2,
  FileCheck2,
  FileText,
  Loader2,
  Lock,
  Share2,
  ShieldAlert,
} from "lucide-react";
import {
  CategoryScoreGrid,
  OverallScoreGauge,
} from "@/components/ScoreGauge";
import { CrawlerMatrix } from "@/components/CrawlerMatrix";
import type {
  AuditFinding,
  CategoryScoresJson,
  CrawlerStatusEntry,
} from "@/db/schema";

interface TeaserAuditView {
  id: string;
  publicSlug: string;
  targetUrl: string;
  domain: string;
  overallScore: number;
  pagesScanned: number;
  categoryScores: CategoryScoresJson;
  crawlerStatus: CrawlerStatusEntry[];
  findings: AuditFinding[];
  teaser: boolean;
}

const EXAMPLE_DOMAINS = ["example.com", "nextjs.org"] as const;

function normalizeAuditPayload(
  raw: Record<string, unknown>,
  isTeaser: boolean
): TeaserAuditView {
  const categoryScores = (raw.categoryScores ??
    raw.categoryScoresJson ??
    {}) as CategoryScoresJson;
  const crawlerStatus = (raw.crawlerStatus ??
    raw.crawlerStatusJson ??
    []) as CrawlerStatusEntry[];
  const allFindings = (raw.findings ??
    raw.findingsJson ??
    []) as AuditFinding[];

  return {
    id: String(raw.id ?? ""),
    publicSlug: String(raw.publicSlug ?? ""),
    targetUrl: String(raw.targetUrl ?? ""),
    domain: String(raw.domain ?? ""),
    overallScore: Number(raw.overallScore ?? 0),
    pagesScanned: Number(raw.pagesScanned ?? 1),
    categoryScores,
    crawlerStatus,
    findings: allFindings.slice(0, 3),
    teaser: isTeaser,
  };
}

function SeverityBadge({ severity }: { severity: AuditFinding["severity"] }) {
  if (severity === "critical") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-700 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-rose-800">
        <ShieldAlert className="h-3 w-3" />
        Critical
      </span>
    );
  }
  if (severity === "warning") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#111111] bg-[#F7B928]/25 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#111111]">
        <AlertTriangle className="h-3 w-3" />
        Warning
      </span>
    );
  }
  if (severity === "pass") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-700 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
        <CheckCircle2 className="h-3 w-3" />
        Pass
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-[#111111] bg-[#FAF0E8] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#111111]">
      Info
    </span>
  );
}

export function HomeScannerClient() {
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TeaserAuditView | null>(null);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError("Enter a website URL to scan (e.g. example.com).");
      return;
    }

    const normalizedUrl = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: normalizedUrl }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Unable to complete audit. Please try again.");
        return;
      }

      if (data?.audit) {
        setResult(normalizeAuditPayload(data.audit, Boolean(data.teaser)));
      }
    } catch {
      setError("Network error while running live GEO audit.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex-1 bg-[#FBF1EA] text-[#111111]">
      {/* Hero & Command-Bar Scanner */}
      <section className="border-b-2 border-[#111111] py-16 sm:py-22">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="max-w-3xl">
            <span className="inline-block -rotate-1 rounded-md border border-[#111111] bg-[#F7B928] px-3 py-1 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#111111]">
              AI SEARCH READINESS · WHITE-LABEL GEO
            </span>
            <h1 className="font-display mt-4 text-4xl font-extrabold uppercase tracking-tight text-[#111111] sm:text-6xl sm:leading-[0.98]">
              See which articles AI cites for your competitors—and get your brand listed.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#52525B] sm:text-lg">
              Run a live 100-point GEO audit in seconds. Inspect AI crawler
              permissions,{" "}
              <code className="rounded border border-[#111111]/20 bg-[#FFFFFF] px-1.5 py-0.5 font-mono text-sm text-[#111111]">
                /llms.txt
              </code>{" "}
              discovery, entity JSON-LD markup, and answer citability — then export
              white-label client pitch reports.
            </p>
          </div>

          <form onSubmit={handleScan} className="mt-8">
            <div className="flex flex-col gap-2.5 rounded-xl border-2 border-[#111111] bg-[#FFFFFF] p-2 shadow-[4px_4px_0px_#111111] sm:flex-row sm:items-center">
              <div className="flex flex-1 items-center min-w-0">
                <span className="shrink-0 select-none rounded-md border border-[#111111] bg-[#FAF0E8] px-2.5 py-1.5 font-mono text-xs font-semibold text-[#111111]">
                  https://
                </span>
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="yourclient.com"
                  aria-label="Target website URL"
                  disabled={loading}
                  className="h-10 w-full bg-transparent px-3 font-mono text-sm text-[#111111] placeholder:text-[#52525B]/60 focus:outline-none disabled:opacity-60"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#111111] bg-[#A8382B] px-5 text-sm font-semibold text-white hover:bg-[#8F2E23] disabled:cursor-not-allowed disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Scanning Live Site...</span>
                  </>
                ) : (
                  <>
                    <span>Run GEO Audit</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#52525B]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">Quick-try:</span>
                {EXAMPLE_DOMAINS.map((domain) => (
                  <button
                    key={domain}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setUrlInput(domain);
                      setError(null);
                    }}
                    className="rounded-md border border-[#111111] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#111111] hover:bg-[#FAF0E8] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {domain}
                  </button>
                ))}
              </div>
              <Link
                href="/report/demo"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-[#FAF0E8] px-3 py-1 font-mono text-[11px] font-semibold text-[#111111] hover:bg-[#F7B928] transition-colors"
              >
                <FileText className="h-3.5 w-3.5 text-[#A8382B]" />
                <span>View Sample Pitch Report</span>
              </Link>
            </div>
          </form>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-700 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
              {error}
            </div>
          )}

          {loading && (
            <div className="mt-6 flex items-center gap-3 rounded-lg border border-[#111111] bg-[#FFFFFF] px-4 py-3.5 text-sm text-[#111111]">
              <Loader2 className="h-4 w-4 animate-spin text-[#A8382B] shrink-0" />
              <span>
                Crawling target pages, inspecting{" "}
                <code className="font-mono font-semibold">robots.txt</code> &amp;{" "}
                <code className="font-mono font-semibold">llms.txt</code>, and scoring
                entity signals...
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Dark AI-Engine Social Proof Strip */}
      <section className="border-b-2 border-[#111111] bg-[#111111] py-3.5 text-[#FBF1EA]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#F7B928]">
            BENCHMARKED ACROSS AI ANSWER ENGINES
          </span>
          <p className="font-mono text-xs font-medium tracking-wide text-[#FBF1EA]/90">
            ChatGPT · Claude · Perplexity · Google AI Overviews · Gemini
          </p>
        </div>
      </section>

      {/* Live Teaser Results */}
      {result && (
        <section className="border-b-2 border-[#111111] py-12">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 space-y-8">
            {/* Executive Score Bar */}
            <div className="flex flex-col gap-6 rounded-xl border-2 border-[#111111] bg-[#FFFFFF] p-6 shadow-[4px_4px_0px_#111111] sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                    <span className="h-2 w-2 rounded-full bg-emerald-700" />
                    Live Audit Complete
                  </span>
                  <span className="text-[#52525B]/50">/</span>
                  <span className="tabular-nums font-semibold text-[#111111]">
                    {result.pagesScanned} pages scanned
                  </span>
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-[#111111]">
                  {result.domain}
                </h2>
                <p className="font-mono text-xs text-[#52525B] break-all">
                  {result.targetUrl}
                </p>
              </div>
              <div className="shrink-0 sm:pl-6 sm:border-l sm:border-[#111111]/20">
                <OverallScoreGauge score={result.overallScore} />
              </div>
            </div>

            {/* 2-Column Breakdown: Category Scores + Crawler Matrix */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                  Category Breakdown (0–25 each)
                </h3>
                <CategoryScoreGrid scores={result.categoryScores} />
              </div>

              <div className="lg:col-span-5 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                  AI Crawler Access Matrix
                </h3>
                <CrawlerMatrix crawlers={result.crawlerStatus} />
              </div>
            </div>

            {/* Top Priority Findings */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                Top Priority Findings
              </h3>
              <div className="space-y-3">
                {result.findings.map((finding) => (
                  <div
                    key={finding.id}
                    className="rounded-lg border border-[#111111] bg-[#FFFFFF] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <SeverityBadge severity={finding.severity} />
                        <span className="text-sm font-bold text-[#111111]">
                          {finding.title}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] font-medium text-[#52525B]">
                        {finding.category}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[#111111]/85">
                      {finding.description}
                    </p>
                    {finding.recommendation && (
                      <p className="mt-2 text-xs text-[#52525B]">
                        <span className="font-semibold text-[#111111]">
                          Recommendation:{" "}
                        </span>
                        {finding.recommendation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Restrained /signup Conversion Card */}
            <div className="rounded-xl border-2 border-[#111111] bg-[#FFFFFF] p-6 shadow-[4px_4px_0px_#111111] sm:p-8">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-xl space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 rounded bg-[#F7B928] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                    <Lock className="h-3.5 w-3.5" />
                    <span>Workspace Features Unlocked Free on Signup</span>
                  </div>
                  <h3 className="text-xl font-bold tracking-tight text-[#111111]">
                    Unlock Copy-Paste Auto-Fixes &amp; White-Label Client Reports
                  </h3>
                  <p className="text-sm leading-relaxed text-[#52525B]">
                    Create a free workspace to copy generated{" "}
                    <code className="font-mono font-semibold text-[#111111]">
                      llms.txt
                    </code>
                    ,{" "}
                    <code className="font-mono font-semibold text-[#111111]">
                      robots.txt
                    </code>
                    , and{" "}
                    <code className="font-mono font-semibold text-[#111111]">
                      schema-org-faq.json
                    </code>{" "}
                    artifacts, run AI answer capsule rewrites, and share branded PDF
                    pitch reports.
                  </p>
                  <div className="flex flex-wrap gap-4 pt-1 text-xs font-medium text-[#111111]">
                    <span className="inline-flex items-center gap-1.5">
                      <FileCode2 className="h-3.5 w-3.5 text-[#A8382B]" />
                      Auto-Fix Artifacts
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <FileCheck2 className="h-3.5 w-3.5 text-[#A8382B]" />
                      AI Answer Rewrites
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Share2 className="h-3.5 w-3.5 text-[#A8382B]" />
                      White-Label Pitch Links
                    </span>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
                  <Link
                    href="/signup"
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#111111] bg-[#A8382B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#8F2E23] transition-colors"
                  >
                    <span>Create Free Workspace</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center rounded-lg border border-[#111111] bg-[#FAF0E8] px-5 py-2.5 text-sm font-semibold text-[#111111] hover:bg-[#FBF1EA] transition-colors"
                  >
                    Sign In
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Value Props */}
      <section className="py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-[#111111] bg-[#FFFFFF] p-6">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#A8382B]">
                01 / Scoring
              </p>
              <h3 className="mt-2 text-base font-bold tracking-tight text-[#111111]">
                4-Pillar Technical GEO Scoring
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
                Deterministic scoring across AI crawler access, LLM discovery
                structure, JSON-LD entity markup, and answer-ready content
                density.
              </p>
            </div>
            <div className="rounded-xl border border-[#111111] bg-[#FFFFFF] p-6">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#A8382B]">
                02 / Remediation
              </p>
              <h3 className="mt-2 text-base font-bold tracking-tight text-[#111111]">
                Copy-Paste Auto-Fix Artifacts
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
                Every audit generates ready-to-deploy{" "}
                <code className="font-mono font-semibold text-[#111111]">
                  llms.txt
                </code>
                , AI-friendly{" "}
                <code className="font-mono font-semibold text-[#111111]">
                  robots.txt
                </code>
                , and{" "}
                <code className="font-mono font-semibold text-[#111111]">
                  Organization + FAQPage
                </code>{" "}
                JSON-LD.
              </p>
            </div>
            <div className="rounded-xl border border-[#111111] bg-[#FFFFFF] p-6">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#A8382B]">
                03 / Delivery
              </p>
              <h3 className="mt-2 text-base font-bold tracking-tight text-[#111111]">
                100% White-Label Pitch Reports
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
                Agency plans strip all platform branding and render your agency
                logo, brand color, and custom call-to-action on shareable
                PDF-ready links.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
