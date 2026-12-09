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
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-rose-100 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-rose-900">
        <ShieldAlert className="h-3 w-3" />
        Critical
      </span>
    );
  }
  if (severity === "warning") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-[#F7B928] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#111111]">
        <AlertTriangle className="h-3 w-3" />
        Warning
      </span>
    );
  }
  if (severity === "pass") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-emerald-900">
        <CheckCircle2 className="h-3 w-3" />
        Pass
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-sm border border-[#111111] bg-[#FAF0E8] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#111111]">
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
    <div className="min-h-screen flex flex-col bg-[#FBF1EA] text-[#111111]">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 space-y-8">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#555555] hover:text-[#A8382B] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Workspace</span>
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24 text-sm text-[#555555]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#A8382B]" />
            Loading audit details...
          </div>
        ) : error || !audit ? (
          <div className="rounded-md border border-[#111111] bg-rose-50 p-4 text-sm font-medium text-rose-800">
            {error || "Audit not found."}
          </div>
        ) : (
          <>
            {/* Audit Header */}
            <div className="flex flex-col gap-6 rounded-md border border-[#111111] bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#555555]">
                  <span className="font-mono tabular-nums">
                    {new Date(audit.createdAt).toLocaleString()}
                  </span>
                  <span className="text-[#111111]/30">/</span>
                  <span className="font-mono font-semibold tabular-nums text-[#111111]">
                    {audit.pagesScanned} pages scanned
                  </span>
                  <span className="text-[#111111]/30">/</span>
                  <span className="font-mono text-[#555555]">
                    /{audit.publicSlug}
                  </span>
                </div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-[#111111]">
                  {audit.domain}
                </h1>
                <p className="text-xs font-mono text-[#555555] break-all">
                  {audit.targetUrl}
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleShareReport}
                    className="inline-flex items-center gap-2 rounded-md border border-[#111111] bg-[#111111] px-3.5 py-2 text-xs font-semibold text-[#FBF1EA] hover:bg-[#2a2a2a] transition-colors cursor-pointer"
                  >
                    {copiedShareUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#F7B928]" />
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
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-[#FAF0E8] px-3 py-2 text-xs font-semibold text-[#111111] hover:bg-[#111111] hover:text-[#FBF1EA] transition-colors"
                  >
                    <span>Preview PDF / Public View</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleVerifyFixes}
                    disabled={verifying}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#A8382B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#8F2E23] disabled:cursor-not-allowed disabled:opacity-60 transition-colors cursor-pointer"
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
                  <div className="mt-2 rounded-md border border-[#111111] bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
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
            <section className="rounded-md border border-[#111111] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#111111]">
                  <BarChart3 className="h-4 w-4 text-[#A8382B]" />
                  <span>Pitch Report Analytics</span>
                </h2>
                <span className="text-xs text-[#555555]">
                  Last opened:{" "}
                  <span className="font-mono font-semibold tabular-nums text-[#111111]">
                    {analytics?.lastOpenedAt
                      ? new Date(analytics.lastOpenedAt).toLocaleString()
                      : "Not opened yet"}
                  </span>
                </span>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-md border border-[#111111] bg-[#FAF0E8] p-4">
                  <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                    <Eye className="h-3.5 w-3.5 text-[#A8382B]" />
                    <span>Total Views</span>
                  </div>
                  <div className="mt-1.5 text-2xl font-bold tabular-nums text-[#111111]">
                    {analytics?.totalViews ?? 0}
                  </div>
                </div>
                <div className="rounded-md border border-[#111111] bg-[#FAF0E8] p-4">
                  <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                    <Clock className="h-3.5 w-3.5 text-[#A8382B]" />
                    <span>Avg Time Spent</span>
                  </div>
                  <div className="mt-1.5 text-2xl font-bold tabular-nums text-[#111111]">
                    {formatDuration(analytics?.avgDurationSeconds ?? 0)}
                  </div>
                </div>
                <div className="rounded-md border border-[#111111] bg-[#FAF0E8] p-4">
                  <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                    <MousePointerClick className="h-3.5 w-3.5 text-[#A8382B]" />
                    <span>CTA Clicks</span>
                  </div>
                  <div className="mt-1.5 text-2xl font-bold tabular-nums text-[#111111]">
                    {analytics?.ctaClicks ?? 0}
                  </div>
                </div>
              </div>
            </section>

            {/* Progressive Disclosure Horizontal Tabs */}
            <div className="border-b border-[#111111]">
              <nav
                aria-label="Audit detail sections"
                className="-mb-px flex flex-wrap gap-1 sm:gap-2"
              >
                <button
                  type="button"
                  onClick={() => setActiveSection("overview")}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                    activeSection === "overview"
                      ? "border-[#A8382B] bg-white text-[#111111] border-t border-x border-t-[#111111] border-x-[#111111] rounded-t-md"
                      : "border-transparent text-[#555555] hover:text-[#111111]"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Overview &amp; Findings</span>
                  <span className="rounded-sm border border-[#111111] bg-[#F7B928] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#111111]">
                    {audit.findingsJson.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection("autofix")}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                    activeSection === "autofix"
                      ? "border-[#A8382B] bg-white text-[#111111] border-t border-x border-t-[#111111] border-x-[#111111] rounded-t-md"
                      : "border-transparent text-[#555555] hover:text-[#111111]"
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  <span>Auto-Fix Snippets</span>
                  <span className="rounded-sm border border-[#111111] bg-[#FAF0E8] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#111111]">
                    {artifacts.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection("rewrites")}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                    activeSection === "rewrites"
                      ? "border-[#A8382B] bg-white text-[#111111] border-t border-x border-t-[#111111] border-x-[#111111] rounded-t-md"
                      : "border-transparent text-[#555555] hover:text-[#111111]"
                  }`}
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>AI Rewrites</span>
                  {rewrites.length > 0 && (
                    <span className="rounded-sm border border-[#111111] bg-[#FAF0E8] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#111111]">
                      {rewrites.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection("citations")}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                    activeSection === "citations"
                      ? "border-[#A8382B] bg-white text-[#111111] border-t border-x border-t-[#111111] border-x-[#111111] rounded-t-md"
                      : "border-transparent text-[#555555] hover:text-[#111111]"
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Live Citations</span>
                  {citations.length > 0 && (
                    <span className="rounded-sm border border-[#111111] bg-[#FAF0E8] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#111111]">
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
                  <h2 className="mb-3 font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                    Category Breakdown
                  </h2>
                  <CategoryScoreGrid scores={audit.categoryScoresJson} />
                </section>

                {/* Crawler Matrix */}
                <section>
                  <h2 className="mb-3 font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                    AI Crawler Access Matrix
                  </h2>
                  <CrawlerMatrix crawlers={audit.crawlerStatusJson} />
                </section>

                {/* Full Findings List */}
                <section>
                  <h2 className="mb-3 flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                    <FileCheck2 className="h-3.5 w-3.5 text-[#A8382B]" />
                    <span>
                      All Audit Findings{" "}
                      <span className="font-mono tabular-nums text-[#111111]">
                        ({audit.findingsJson.length})
                      </span>
                    </span>
                  </h2>
                  <div className="space-y-3">
                    {audit.findingsJson.map((finding) => (
                      <div
                        key={finding.id}
                        className="rounded-md border border-[#111111] bg-white p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <FindingSeverityBadge severity={finding.severity} />
                            <span className="text-sm font-bold text-[#111111]">
                              {finding.title}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-[#555555]">
                            {finding.category}
                          </span>
                        </div>
                        <p className="mt-2 text-sm text-[#333333]">
                          {finding.description}
                        </p>
                        {finding.recommendation && (
                          <p className="mt-2 text-xs text-[#555555]">
                            <span className="font-bold text-[#111111]">
                              Recommendation:{" "}
                            </span>
                            {finding.recommendation}
                          </p>
                        )}
                        {finding.url && (
                          <p className="mt-1.5 font-mono text-[11px] text-[#555555] break-all">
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
              <section className="rounded-md border border-[#111111] bg-white p-5 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#111111]">
                      <FileCode2 className="h-4 w-4 text-[#A8382B]" />
                      <span>Copy-Paste Auto-Fix Snippets</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-[#555555]">
                      Deploy these generated files directly to your client&apos;s
                      domain root or HTML head.
                    </p>
                  </div>
                  {activeArtifact && (
                    <button
                      type="button"
                      onClick={() => handleCopyArtifact(activeArtifact.content)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-[#FAF0E8] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#111111] hover:text-[#FBF1EA] transition-colors self-start cursor-pointer"
                    >
                      {copiedArtifact ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-700" />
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
                    <div className="mt-4 flex flex-wrap gap-2 border-b border-[#111111]/20 pb-3">
                      {artifacts.map((art, idx) => (
                        <button
                          key={art.filename}
                          type="button"
                          onClick={() => {
                            setActiveArtifactIdx(idx);
                            setCopiedArtifact(false);
                          }}
                          className={`rounded-sm border border-[#111111] px-3 py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                            idx === activeArtifactIdx
                              ? "bg-[#111111] text-[#FBF1EA]"
                              : "bg-[#FAF0E8] text-[#111111] hover:bg-white"
                          }`}
                        >
                          {art.filename}
                        </button>
                      ))}
                    </div>
                    {activeArtifact && (
                      <div className="mt-4 space-y-2">
                        {activeArtifact.description && (
                          <p className="text-xs text-[#555555]">
                            {activeArtifact.description}
                          </p>
                        )}
                        <pre className="max-h-96 overflow-auto rounded-md border border-[#111111] bg-[#111111] p-4 font-mono text-xs leading-relaxed text-[#FBF1EA]">
                          {activeArtifact.content}
                        </pre>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="mt-4 text-xs text-[#555555]">
                    No auto-fix artifacts available for this audit.
                  </p>
                )}
              </section>
            )}

            {/* Tab 3: AI Rewrites */}
            {activeSection === "rewrites" && (
              <section className="rounded-md border border-[#111111] bg-white p-5 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#111111]">
                      <Wand2 className="h-4 w-4 text-[#A8382B]" />
                      <span>AI Answer Capsule Rewrites</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-[#555555]">
                      Rewrites weak sections into concise, citation-ready factual
                      capsules for LLM answer engines.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateRewrites}
                    disabled={rewriting}
                    className="inline-flex items-center gap-2 rounded-md bg-[#A8382B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#8F2E23] disabled:cursor-not-allowed disabled:opacity-60 transition-colors self-start cursor-pointer"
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
                  <div className="mt-4 rounded-md border border-[#111111] bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                    {rewriteError}
                  </div>
                )}

                {rewrites.length > 0 ? (
                  <div className="mt-5 space-y-4">
                    {rewrites.map((rw, idx) => (
                      <div
                        key={`${rw.section}-${idx}`}
                        className="rounded-md border border-[#111111] bg-[#FAF0E8] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#111111]">
                            {rw.section}
                          </span>
                          <span className="text-xs font-mono text-[#555555] truncate max-w-xs">
                            {rw.url}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div className="rounded-md border border-[#111111] bg-white p-3">
                            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                              Original Context
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-[#444444]">
                              {rw.originalText}
                            </p>
                          </div>
                          <div className="rounded-md border border-[#111111] bg-emerald-50 p-3">
                            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-900">
                              GEO Answer Capsule
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-[#111111]">
                              {rw.rewrittenText}
                            </p>
                          </div>
                        </div>
                        {rw.rationale && (
                          <p className="text-xs text-[#444444]">
                            <span className="font-bold text-[#111111]">
                              Why it works:{" "}
                            </span>
                            {rw.rationale}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-5 rounded-md border border-dashed border-[#111111] bg-[#FAF0E8] p-8 text-center">
                    <p className="text-xs font-semibold text-[#111111]">
                      No answer capsule rewrites generated yet
                    </p>
                    <p className="mt-1 text-xs text-[#555555]">
                      Click &ldquo;Generate AI Rewrites&rdquo; above to create
                      citation-ready rewrites for weak page sections.
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* Tab 4: Live Citations */}
            {activeSection === "citations" && (
              <section className="rounded-md border border-[#111111] bg-white p-5 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#111111]">
                      <Search className="h-4 w-4 text-[#A8382B]" />
                      <span>Live AI Citation &amp; Competitor Check</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-[#555555]">
                      Queries Perplexity Sonar live AI search to measure whether{" "}
                      <span className="font-mono font-semibold text-[#111111]">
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
                    className="h-9 flex-1 rounded-md border border-[#111111] bg-[#FAF0E8] px-3 text-xs text-[#111111] placeholder:text-[#666666] focus:border-[#A8382B] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={checkingCitations}
                    className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md bg-[#A8382B] px-4 text-xs font-semibold text-white hover:bg-[#8F2E23] disabled:cursor-not-allowed disabled:opacity-60 transition-colors cursor-pointer"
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
                  <div className="mt-4 flex flex-col gap-3 rounded-md border border-[#111111] bg-[#F7B928]/25 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-2.5 text-xs text-[#111111]">
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#111111]" />
                      <div>
                        <p className="font-bold">
                          Live Citation Checks require SOLO plan or higher
                        </p>
                        <p className="mt-0.5 text-[#444444]">
                          {citationError}
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/dashboard/settings"
                      className="inline-flex shrink-0 items-center rounded-sm border border-[#111111] bg-[#F7B928] px-3 py-1.5 text-xs font-bold text-[#111111] hover:bg-[#e5aa20] transition-colors"
                    >
                      View Plan Limits
                    </Link>
                  </div>
                ) : (
                  citationError && (
                    <div className="mt-4 rounded-md border border-[#111111] bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                      {citationError}
                    </div>
                  )
                )}

                {competitors.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {competitors.map((comp) => (
                      <span
                        key={comp.domain}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-[#111111] bg-[#FAF0E8] px-2.5 py-1 text-xs text-[#111111]"
                      >
                        <span className="font-mono font-semibold">{comp.domain}</span>
                        <span className="rounded-sm border border-[#111111] bg-[#F7B928] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#111111]">
                          {comp.citations}
                        </span>
                      </span>
                    ))}
                  </div>
                )}

                {citations.length > 0 && (
                  <div className="mt-4 overflow-hidden rounded-md border border-[#111111] bg-white">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#111111] bg-[#111111] font-mono text-[11px] uppercase tracking-wider text-[#FBF1EA]">
                          <tr>
                            <th className="px-4 py-2.5 font-semibold">Query</th>
                            <th className="px-4 py-2.5 font-semibold">Engine</th>
                            <th className="px-4 py-2.5 font-semibold">Cited</th>
                            <th className="px-4 py-2.5 font-semibold">Sources</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#111111]/15">
                          {citations.map((c, idx) => (
                            <tr key={`${c.query}-${idx}`} className="hover:bg-[#FAF0E8]/60">
                              <td className="px-4 py-2.5 font-semibold text-[#111111]">
                                {c.query}
                                {c.snippet && (
                                  <p className="mt-1 text-[11px] font-normal text-[#555555] line-clamp-2">
                                    {c.snippet}
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[#555555]">
                                {c.engine}
                              </td>
                              <td className="px-4 py-2.5">
                                {c.cited ? (
                                  <span className="inline-flex items-center rounded-sm border border-[#111111] bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-emerald-900">
                                    Yes{c.position ? ` (#${c.position})` : ""}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center rounded-sm border border-[#111111] bg-[#FAF0E8] px-2 py-0.5 text-[11px] font-semibold text-[#555555]">
                                    Not cited
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[11px] text-[#555555]">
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
        <div className="min-h-screen bg-[#FBF1EA] text-[#111111]">
          <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <div className="flex items-center justify-center py-24 text-sm text-[#555555]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#A8382B]" />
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
