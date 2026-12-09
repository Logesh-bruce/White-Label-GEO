"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileCheck2,
  FileCode2,
  Loader2,
  Lock,
  MousePointerClick,
  RefreshCw,
  Search,
  Share2,
  ShieldAlert,
  SlidersHorizontal,
  Wand2,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import {
  CategoryScoreGrid,
  OverallScoreGauge,
} from "@/components/ScoreGauge";
import { CrawlerMatrix } from "@/components/CrawlerMatrix";
import { VerifyProofCard } from "@/components/VerifyProofCard";
import type {
  Audit,
  AuditFinding,
  CitationResult,
  RewriteResult,
} from "@/db/schema";

interface CompetitorSummary {
  domain: string;
  citations: number;
}

interface AuditAnalytics {
  totalViews: number;
  avgDurationSeconds: number;
  ctaClicks: number;
  lastOpenedAt: string | null;
}

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}m ${secs}s`;
}

function FindingSeverityBadge({
  severity,
}: {
  severity: AuditFinding["severity"];
}) {
  if (severity === "critical") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium uppercase text-rose-400">
        <ShieldAlert className="h-3 w-3" />
        Critical
      </span>
    );
  }
  if (severity === "warning") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium uppercase text-amber-400">
        <AlertTriangle className="h-3 w-3" />
        Warning
      </span>
    );
  }
  if (severity === "pass") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium uppercase text-emerald-400">
        <CheckCircle2 className="h-3 w-3" />
        Pass
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-medium uppercase text-slate-300">
      Info
    </span>
  );
}

function AuditDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [audit, setAudit] = useState<Audit | null>(null);
  const [analytics, setAnalytics] = useState<AuditAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Verify fixes re-scan
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  // Progressive disclosure section tab
  const [activeSection, setActiveSection] = useState<
    "overview" | "autofix" | "rewrites" | "citations"
  >("overview");

  // Auto-fix tabs
  const [activeArtifactIdx, setActiveArtifactIdx] = useState(0);
  const [copiedArtifact, setCopiedArtifact] = useState(false);
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);

  // Rewrites
  const [rewrites, setRewrites] = useState<RewriteResult[]>([]);
  const [rewriting, setRewriting] = useState(false);
  const [rewriteError, setRewriteError] = useState<string | null>(null);

  // Citations
  const [citations, setCitations] = useState<CitationResult[]>([]);
  const [competitors, setCompetitors] = useState<CompetitorSummary[]>([]);
  const [industryHint, setIndustryHint] = useState("");
  const [checkingCitations, setCheckingCitations] = useState(false);
  const [citationError, setCitationError] = useState<string | null>(null);
  const [citationLocked, setCitationLocked] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(`/api/audits/${id}`, { cache: "no-store" });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          if (active) setError(json?.error || "Audit not found.");
          return;
        }
        if (active && json?.audit) {
          const loaded = json.audit as Audit;
          setAudit(loaded);
          if (json?.analytics) {
            setAnalytics(json.analytics as AuditAnalytics);
          }
          if (loaded.rewritesJson) setRewrites(loaded.rewritesJson);
          if (loaded.citationResultsJson)
            setCitations(loaded.citationResultsJson);
        }
      } catch {
        if (active) setError("Network error loading audit.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, router]);

  const handleCopyArtifact = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedArtifact(true);
      setTimeout(() => setCopiedArtifact(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  const handleShareReport = async () => {
    if (!audit) return;
    const url = `${window.location.origin}/report/${audit.publicSlug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShareUrl(true);
      setTimeout(() => setCopiedShareUrl(false), 2000);
    } catch {
      // ignore
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleVerifyFixes = async () => {
    if (!audit) return;
    setVerifying(true);
    setVerifyError(null);

    try {
      const res = await fetch(`/api/audits/${audit.id}/verify`, {
        method: "POST",
      });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setVerifyError(json?.error || "Failed to re-scan and verify fixes.");
        return;
      }
      if (json?.audit?.id) {
        router.push(`/dashboard/audits/${json.audit.id}`);
      }
    } catch {
      setVerifyError("Network error while verifying fixes.");
    } finally {
      setVerifying(false);
    }
  };

  const handleGenerateRewrites = async () => {
    if (!audit) return;
    setRewriting(true);
    setRewriteError(null);

    try {
      const res = await fetch("/api/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ auditId: audit.id }),
      });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setRewriteError(json?.error || "Failed to generate AI rewrites.");
        return;
      }
      if (Array.isArray(json?.rewrites)) {
        setRewrites(json.rewrites);
      }
    } catch {
      setRewriteError("Network error while generating rewrites.");
    } finally {
      setRewriting(false);
    }
  };

  const handleCheckCitations = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!audit) return;
    setCheckingCitations(true);
    setCitationError(null);
    setCitationLocked(false);

    try {
      const res = await fetch("/api/citations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auditId: audit.id,
          industryHint: industryHint.trim() || undefined,
        }),
      });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = await res.json();
      if (res.status === 403) {
        setCitationLocked(true);
        setCitationError(
          json?.error || "Live citation checks require SOLO plan or higher."
        );
        return;
      }
      if (!res.ok) {
        setCitationError(json?.error || "Failed to run live citation check.");
        return;
      }
      if (Array.isArray(json?.results)) {
        setCitations(json.results);
      }
      if (Array.isArray(json?.competitorSummary)) {
        setCompetitors(json.competitorSummary);
      }
    } catch {
      setCitationError("Network error while checking citations.");
    } finally {
      setCheckingCitations(false);
    }
  };

  const artifacts = audit?.autofixJson ?? [];
  const activeArtifact = artifacts[activeArtifactIdx] ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 space-y-8">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Workspace</span>
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24 text-sm text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
            Loading audit details...
          </div>
        ) : error || !audit ? (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
            {error || "Audit not found."}
          </div>
        ) : (
          <>
            {/* Audit Header */}
            <div className="flex flex-col gap-6 rounded-lg border border-slate-800/90 bg-[#0f1523] p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="font-mono tabular-nums">
                    {new Date(audit.createdAt).toLocaleString()}
                  </span>
                  <span className="text-slate-600">/</span>
                  <span className="font-mono tabular-nums">
                    {audit.pagesScanned} pages scanned
                  </span>
                  <span className="text-slate-600">/</span>
                  <span className="font-mono text-slate-500">
                    /{audit.publicSlug}
                  </span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-white">
                  {audit.domain}
                </h1>
                <p className="text-xs font-mono text-slate-400 break-all">
                  {audit.targetUrl}
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleShareReport}
                    className="inline-flex items-center gap-2 rounded-md bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors cursor-pointer"
                  >
                    {copiedShareUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Link Copied &amp; Opened</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="h-3.5 w-3.5" />
                        <span>Share Pitch Report</span>
                        <ExternalLink className="h-3 w-3 opacity-80" />
                      </>
                    )}
                  </button>
                  <Link
                    href={`/report/${audit.publicSlug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/90 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
                  >
                    <span>Preview PDF / Public View</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleVerifyFixes}
                    disabled={verifying}
                    className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {verifying ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Verifying Fixes...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Re-Scan &amp; Verify Fixes</span>
                      </>
                    )}
                  </button>
                </div>
                {verifyError && (
                  <div className="mt-2 rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {verifyError}
                  </div>
                )}
              </div>
              <div className="shrink-0">
                <OverallScoreGauge score={audit.overallScore} />
              </div>
            </div>

            {audit.diffSummaryJson && (
              <VerifyProofCard diff={audit.diffSummaryJson} />
            )}

            {/* Pitch Report Analytics */}
            <section className="rounded-lg border border-slate-800/90 bg-[#0f1523] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <BarChart3 className="h-4 w-4 text-indigo-400" />
                  <span>Pitch Report Analytics</span>
                </h2>
                <span className="text-xs text-slate-400">
                  Last opened:{" "}
                  <span className="font-mono tabular-nums text-slate-200">
                    {analytics?.lastOpenedAt
                      ? new Date(analytics.lastOpenedAt).toLocaleString()
                      : "Not opened yet"}
                  </span>
                </span>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-md border border-slate-800/90 bg-slate-950 p-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                    <Eye className="h-3.5 w-3.5 text-indigo-400" />
                    <span>Total Views</span>
                  </div>
                  <div className="mt-1.5 text-2xl font-bold tabular-nums text-white">
                    {analytics?.totalViews ?? 0}
                  </div>
                </div>
                <div className="rounded-md border border-slate-800/90 bg-slate-950 p-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-indigo-400" />
                    <span>Avg Time Spent</span>
                  </div>
                  <div className="mt-1.5 text-2xl font-bold tabular-nums text-white">
                    {formatDuration(analytics?.avgDurationSeconds ?? 0)}
                  </div>
                </div>
                <div className="rounded-md border border-slate-800/90 bg-slate-950 p-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                    <MousePointerClick className="h-3.5 w-3.5 text-indigo-400" />
                    <span>CTA Clicks</span>
                  </div>
                  <div className="mt-1.5 text-2xl font-bold tabular-nums text-white">
                    {analytics?.ctaClicks ?? 0}
                  </div>
                </div>
              </div>
            </section>

            {/* Progressive Disclosure Horizontal Tabs */}
            <div className="border-b border-slate-800">
              <nav
                aria-label="Audit detail sections"
                className="-mb-px flex flex-wrap gap-1 sm:gap-2"
              >
                <button
                  type="button"
                  onClick={() => setActiveSection("overview")}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activeSection === "overview"
                      ? "border-indigo-500 text-white"
                      : "border-transparent text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Overview &amp; Findings</span>
                  <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-slate-300">
                    {audit.findingsJson.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection("autofix")}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activeSection === "autofix"
                      ? "border-indigo-500 text-white"
                      : "border-transparent text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  <span>Auto-Fix Snippets</span>
                  <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-slate-300">
                    {artifacts.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection("rewrites")}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activeSection === "rewrites"
                      ? "border-indigo-500 text-white"
                      : "border-transparent text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>AI Rewrites</span>
                  {rewrites.length > 0 && (
                    <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-slate-300">
                      {rewrites.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection("citations")}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activeSection === "citations"
                      ? "border-indigo-500 text-white"
                      : "border-transparent text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Live Citations</span>
                  {citations.length > 0 && (
                    <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-slate-300">
                      {citations.length}
                    </span>
                  )}
                </button>
              </nav>
            </div>

            {/* Tab 1: Overview & Findings */}
            {activeSection === "overview" && (
              <div className="space-y-8">
                {/* Category Scores */}
                <section>
                  <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Category Breakdown
                  </h2>
                  <CategoryScoreGrid scores={audit.categoryScoresJson} />
                </section>

                {/* Crawler Matrix */}
                <section>
                  <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    AI Crawler Access Matrix
                  </h2>
                  <CrawlerMatrix crawlers={audit.crawlerStatusJson} />
                </section>

                {/* Full Findings List */}
                <section>
                  <h2 className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <FileCheck2 className="h-3.5 w-3.5 text-indigo-400" />
                    <span>
                      All Audit Findings{" "}
                      <span className="font-mono tabular-nums text-slate-500">
                        ({audit.findingsJson.length})
                      </span>
                    </span>
                  </h2>
                  <div className="space-y-3">
                    {audit.findingsJson.map((finding) => (
                      <div
                        key={finding.id}
                        className="rounded-lg border border-slate-800/90 bg-[#0f1523] p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <FindingSeverityBadge severity={finding.severity} />
                            <span className="text-sm font-semibold text-white">
                              {finding.title}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] font-medium text-slate-400">
                            {finding.category}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-slate-300">
                          {finding.description}
                        </p>
                        {finding.recommendation && (
                          <p className="mt-2 text-xs text-slate-400">
                            <span className="font-semibold text-slate-300">
                              Recommendation:{" "}
                            </span>
                            {finding.recommendation}
                          </p>
                        )}
                        {finding.url && (
                          <p className="mt-1.5 font-mono text-[11px] text-slate-500 break-all">
                            {finding.url}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* Tab 2: Auto-Fix Snippets */}
            {activeSection === "autofix" && (
              <section className="rounded-lg border border-slate-800/90 bg-[#0f1523] p-5 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-semibold text-white">
                      <FileCode2 className="h-4 w-4 text-indigo-400" />
                      <span>Copy-Paste Auto-Fix Snippets</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Deploy these generated files directly to your client&apos;s
                      domain root or HTML head.
                    </p>
                  </div>
                  {activeArtifact && (
                    <button
                      type="button"
                      onClick={() => handleCopyArtifact(activeArtifact.content)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/90 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors self-start cursor-pointer"
                    >
                      {copiedArtifact ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span className="font-mono">
                            Copy {activeArtifact.filename}
                          </span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {artifacts.length > 0 ? (
                  <>
                    <div className="mt-4 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
                      {artifacts.map((art, idx) => (
                        <button
                          key={art.filename}
                          type="button"
                          onClick={() => {
                            setActiveArtifactIdx(idx);
                            setCopiedArtifact(false);
                          }}
                          className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors cursor-pointer ${
                            idx === activeArtifactIdx
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200"
                          }`}
                        >
                          {art.filename}
                        </button>
                      ))}
                    </div>
                    {activeArtifact && (
                      <div className="mt-4 space-y-2">
                        {activeArtifact.description && (
                          <p className="text-xs text-slate-400">
                            {activeArtifact.description}
                          </p>
                        )}
                        <pre className="max-h-96 overflow-auto rounded-md border border-slate-800/90 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
                          {activeArtifact.content}
                        </pre>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="mt-4 text-xs text-slate-400">
                    No auto-fix artifacts available for this audit.
                  </p>
                )}
              </section>
            )}

            {/* Tab 3: AI Rewrites */}
            {activeSection === "rewrites" && (
              <section className="rounded-lg border border-slate-800/90 bg-[#0f1523] p-5 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-semibold text-white">
                      <Wand2 className="h-4 w-4 text-indigo-400" />
                      <span>AI Answer Capsule Rewrites</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Rewrites weak sections into concise, citation-ready factual
                      capsules for LLM answer engines.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateRewrites}
                    disabled={rewriting}
                    className="inline-flex items-center gap-2 rounded-md bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60 transition-colors self-start cursor-pointer"
                  >
                    {rewriting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Generating Rewrites...</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="h-3.5 w-3.5" />
                        <span>
                          {rewrites.length > 0
                            ? "Regenerate Rewrites"
                            : "Generate AI Rewrites"}
                        </span>
                      </>
                    )}
                  </button>
                </div>

                {rewriteError && (
                  <div className="mt-4 rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {rewriteError}
                  </div>
                )}

                {rewrites.length > 0 ? (
                  <div className="mt-5 space-y-4">
                    {rewrites.map((rw, idx) => (
                      <div
                        key={`${rw.section}-${idx}`}
                        className="rounded-md border border-slate-800/90 bg-slate-950 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-white">
                            {rw.section}
                          </span>
                          <span className="text-xs font-mono text-slate-500 truncate max-w-xs">
                            {rw.url}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div className="rounded-md border border-slate-800 bg-[#0f1523] p-3">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                              Original Context
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                              {rw.originalText}
                            </p>
                          </div>
                          <div className="rounded-md border border-emerald-500/25 bg-emerald-500/5 p-3">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                              GEO Answer Capsule
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                              {rw.rewrittenText}
                            </p>
                          </div>
                        </div>
                        {rw.rationale && (
                          <p className="text-xs text-slate-400">
                            <span className="font-semibold text-slate-300">
                              Why it works:{" "}
                            </span>
                            {rw.rationale}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-5 rounded-md border border-dashed border-slate-800 bg-slate-950/60 p-8 text-center">
                    <p className="text-xs font-medium text-slate-300">
                      No answer capsule rewrites generated yet
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Click &ldquo;Generate AI Rewrites&rdquo; above to create
                      citation-ready rewrites for weak page sections.
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* Tab 4: Live Citations */}
            {activeSection === "citations" && (
              <section className="rounded-lg border border-slate-800/90 bg-[#0f1523] p-5 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="flex items-center gap-2 text-base font-semibold text-white">
                      <Search className="h-4 w-4 text-indigo-400" />
                      <span>Live AI Citation &amp; Competitor Check</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Queries Perplexity Sonar live AI search to measure whether{" "}
                      <span className="font-mono text-slate-300">
                        {audit.domain}
                      </span>{" "}
                      is cited and which competitor domains appear.
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleCheckCitations}
                  className="mt-4 flex flex-col gap-3 sm:flex-row"
                >
                  <input
                    type="text"
                    value={industryHint}
                    onChange={(e) => setIndustryHint(e.target.value)}
                    placeholder="Optional industry hint (e.g. B2B SaaS accounting software)"
                    disabled={checkingCitations}
                    className="h-9 flex-1 rounded-md border border-slate-800/90 bg-slate-950 px-3 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={checkingCitations}
                    className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {checkingCitations ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Checking Live Citations...</span>
                      </>
                    ) : (
                      <span>Run Live Citation Check</span>
                    )}
                  </button>
                </form>

                {citationLocked ? (
                  <div className="mt-4 flex flex-col gap-3 rounded-md border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-2.5 text-xs text-amber-200">
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      <div>
                        <p className="font-semibold">
                          Live Citation Checks require SOLO plan or higher
                        </p>
                        <p className="mt-0.5 text-amber-300/80">
                          {citationError}
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/dashboard/settings"
                      className="inline-flex shrink-0 items-center rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors"
                    >
                      View Plan Limits
                    </Link>
                  </div>
                ) : (
                  citationError && (
                    <div className="mt-4 rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                      {citationError}
                    </div>
                  )
                )}

                {competitors.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {competitors.map((comp) => (
                      <span
                        key={comp.domain}
                        className="inline-flex items-center gap-1.5 rounded border border-slate-700/90 bg-slate-950 px-2.5 py-1 text-xs text-slate-300"
                      >
                        <span className="font-mono">{comp.domain}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-indigo-300">
                          {comp.citations}
                        </span>
                      </span>
                    ))}
                  </div>
                )}

                {citations.length > 0 && (
                  <div className="mt-4 overflow-hidden rounded-md border border-slate-800/90 bg-slate-950">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-800 bg-[#0f1523] text-[11px] uppercase tracking-wider text-slate-400">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Query</th>
                            <th className="px-4 py-2.5 font-medium">Engine</th>
                            <th className="px-4 py-2.5 font-medium">Cited</th>
                            <th className="px-4 py-2.5 font-medium">Sources</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80">
                          {citations.map((c, idx) => (
                            <tr key={`${c.query}-${idx}`}>
                              <td className="px-4 py-2.5 font-medium text-slate-200">
                                {c.query}
                                {c.snippet && (
                                  <p className="mt-1 text-[11px] font-normal text-slate-400 line-clamp-2">
                                    {c.snippet}
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-slate-400">
                                {c.engine}
                              </td>
                              <td className="px-4 py-2.5">
                                {c.cited ? (
                                  <span className="inline-flex items-center rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-emerald-400">
                                    Yes{c.position ? ` (#${c.position})` : ""}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                                    Not cited
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400">
                                {c.sources && c.sources.length > 0
                                  ? c.sources.slice(0, 3).join(", ")
                                  : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default function AuditDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-100">
          <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <div className="flex items-center justify-center py-24 text-sm text-slate-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
              Loading audit report...
            </div>
          </main>
        </div>
      }
    >
      <AuditDetailContent params={params} />
    </Suspense>
  );
}
