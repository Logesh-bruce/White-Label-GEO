"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCode2,
  Globe,
  Loader2,
  Lock,
  Share2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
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

function normalizeAuditPayload(raw: Record<string, unknown>, isTeaser: boolean): TeaserAuditView {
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
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-rose-400">
        <ShieldAlert className="h-3 w-3" />
        Critical
      </span>
    );
  }
  if (severity === "warning") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-amber-400">
        <AlertTriangle className="h-3 w-3" />
        Warning
      </span>
    );
  }
  if (severity === "pass") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-emerald-400">
        <CheckCircle2 className="h-3 w-3" />
        Pass
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-300">
      Info
    </span>
  );
}

export default function HomePage() {
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TeaserAuditView | null>(null);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError("Enter a website URL to scan (e.g. https://example.com).");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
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
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <Navbar />

      <main className="flex-1">
        {/* Hero & Scanner */}
        <section className="border-b border-slate-800/80 bg-slate-950 py-16 sm:py-20">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
                <span>AI Search Readiness &amp; White-Label GEO Audits</span>
              </div>
              <h1 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
                Audit how ChatGPT, Claude &amp; Perplexity read your client&apos;s site.
              </h1>
              <p className="mt-4 text-base leading-relaxed text-slate-400 sm:text-lg">
                Run a live Generative Engine Optimization audit in seconds. Inspect AI crawler
                permissions, <code className="font-mono text-slate-200">/llms.txt</code> discovery,
                entity JSON-LD markup, and answer citability — then export white-label client pitch
                reports.
              </p>
            </div>

            <form
              onSubmit={handleScan}
              className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://yourclient.com"
                  aria-label="Target website URL"
                  disabled={loading}
                  className="h-12 w-full rounded-lg border border-slate-800 bg-slate-900 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-60"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-6 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Scanning Live Site...</span>
                  </>
                ) : (
                  <>
                    <span>Run Free GEO Audit</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {error && (
              <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
                {error}
              </div>
            )}

            {loading && (
              <div className="mt-6 flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-4 text-sm text-slate-300">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-400 shrink-0" />
                <span>
                  Crawling target pages, inspecting{" "}
                  <code className="font-mono text-slate-200">robots.txt</code> &amp;{" "}
                  <code className="font-mono text-slate-200">llms.txt</code>, and scoring entity
                  signals...
                </span>
              </div>
            )}
          </div>
        </section>

        {/* Live Teaser Results */}
        {result && (
          <section className="border-b border-slate-800/80 bg-slate-950 py-12">
            <div className="mx-auto max-w-5xl px-4 sm:px-6 space-y-8">
              <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                    <span>Live Audit Complete</span>
                    <span>•</span>
                    <span className="tabular-nums">{result.pagesScanned} pages scanned</span>
                  </div>
                  <h2 className="mt-1 text-2xl font-bold text-white">{result.domain}</h2>
                  <p className="mt-1 text-xs font-mono text-slate-400 break-all">
                    {result.targetUrl}
                  </p>
                </div>
                <div className="shrink-0">
                  <OverallScoreGauge score={result.overallScore} />
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
                  Category Breakdown (0–25 each)
                </h3>
                <CategoryScoreGrid scores={result.categoryScores} />
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
                  AI Crawler Access Matrix
                </h3>
                <CrawlerMatrix crawlers={result.crawlerStatus} />
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
                  Top Priority Findings
                </h3>
                <div className="space-y-3">
                  {result.findings.map((finding) => (
                    <div
                      key={finding.id}
                      className="rounded-lg border border-slate-800 bg-slate-900/60 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <SeverityBadge severity={finding.severity} />
                          <span className="text-sm font-semibold text-white">
                            {finding.title}
                          </span>
                        </div>
                        <span className="text-xs font-medium text-slate-400">
                          {finding.category}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-slate-300">{finding.description}</p>
                      {finding.recommendation && (
                        <p className="mt-2 text-xs text-slate-400">
                          <span className="font-semibold text-slate-300">Recommendation: </span>
                          {finding.recommendation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Gated Auto-Fix & White-Label Pitch Report CTA */}
              <div className="rounded-xl border border-indigo-500/30 bg-slate-900/90 p-6 sm:p-8">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                  <div className="max-w-xl space-y-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-400">
                      <Lock className="h-3.5 w-3.5" />
                      <span>Workspace Features Unlocked Free on Signup</span>
                    </div>
                    <h3 className="text-xl font-bold text-white">
                      Unlock Copy-Paste Auto-Fixes &amp; White-Label Client Reports
                    </h3>
                    <p className="text-sm text-slate-400">
                      Create a free workspace to copy generated{" "}
                      <code className="font-mono text-slate-200">llms.txt</code>,{" "}
                      <code className="font-mono text-slate-200">robots.txt</code>, and{" "}
                      <code className="font-mono text-slate-200">schema-org-faq.json</code>{" "}
                      artifacts, run AI answer capsule rewrites, and share branded PDF pitch
                      reports.
                    </p>
                    <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <FileCode2 className="h-3.5 w-3.5 text-indigo-400" />
                        Auto-Fix Artifacts
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                        AI Answer Rewrites
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Share2 className="h-3.5 w-3.5 text-indigo-400" />
                        White-Label Pitch Links
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                    <Link
                      href="/signup"
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
                    >
                      <span>Create Free Workspace</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/login"
                      className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-950 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors"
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
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6">
                <h3 className="text-base font-semibold text-white">
                  4-Pillar Technical GEO Scoring
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Deterministic scoring across AI crawler access, LLM discovery structure, JSON-LD
                  entity markup, and answer-ready content density.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6">
                <h3 className="text-base font-semibold text-white">
                  Copy-Paste Auto-Fix Artifacts
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Every audit generates ready-to-deploy{" "}
                  <code className="font-mono text-slate-200">llms.txt</code>, AI-friendly{" "}
                  <code className="font-mono text-slate-200">robots.txt</code>, and{" "}
                  <code className="font-mono text-slate-200">Organization + FAQPage</code> JSON-LD.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6">
                <h3 className="text-base font-semibold text-white">
                  100% White-Label Pitch Reports
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Agency plans strip all platform branding and render your agency logo, brand color,
                  and custom call-to-action on shareable PDF-ready links.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-6 text-xs text-slate-500">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
          <span>GEO Audit Studio — White-Label AI Search Readiness Platform</span>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-slate-300 transition-colors">
              Privacy Notice
            </Link>
            <Link href="/login" className="hover:text-slate-300 transition-colors">
              Log in
            </Link>
            <Link href="/signup" className="hover:text-slate-300 transition-colors">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
