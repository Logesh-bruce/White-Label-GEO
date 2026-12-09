"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Globe,
  Loader2,
  Mail,
  RotateCcw,
  ShieldAlert,
  User,
} from "lucide-react";
import type {
  AuditFinding,
  CategoryScoresJson,
  PlanTier,
} from "@/db/schema";
import {
  CATEGORY_META,
  getScoreBand,
  OverallScoreGauge,
} from "@/components/ScoreGauge";

interface EmbedWidgetClientProps {
  orgSlug: string;
  brandName: string;
  brandLogoUrl: string | null;
  brandColor: string;
  planTier: PlanTier;
}

interface WidgetScanResponse {
  audit: {
    id: string;
    publicSlug: string;
    domain: string;
    overallScore: number;
    categoryScores: CategoryScoresJson;
    findings: AuditFinding[];
  };
  reportUrl: string | null;
  persisted: boolean;
}

function GapSeverityBadge({ severity }: { severity: AuditFinding["severity"] }) {
  if (severity === "critical") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-[#111111] bg-rose-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-rose-900">
        <ShieldAlert className="h-3 w-3" />
        Critical
      </span>
    );
  }
  if (severity === "warning") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-[#111111] bg-[#F7B928] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#111111]">
        <AlertTriangle className="h-3 w-3" />
        Warning
      </span>
    );
  }
  if (severity === "pass") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-[#111111] bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-900">
        <CheckCircle2 className="h-3 w-3" />
        Pass
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center rounded-sm border border-[#111111] bg-[#FAF0E8] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#111111]">
      Info
    </span>
  );
}

/**
 * Minimal, iframe-ready lead-gen GEO audit widget.
 */
export function EmbedWidgetClient({
  orgSlug,
  brandName,
  brandLogoUrl,
  brandColor,
  planTier,
}: EmbedWidgetClientProps) {
  const [url, setUrl] = useState("");
  const [prospectEmail, setProspectEmail] = useState("");
  const [prospectName, setProspectName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WidgetScanResponse | null>(null);

  const isWhiteLabel = planTier === "AGENCY" || planTier === "AGENCY_PRO";
  const activeColor = brandColor || "#A8382B";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/widget/${encodeURIComponent(orgSlug)}/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          prospectEmail: prospectEmail.trim(),
          prospectName: prospectName.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Unable to scan website. Please check the URL.");
        return;
      }
      setResult(json as WidgetScanResponse);
    } catch {
      setError("Network error while running audit. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    setError(null);
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#FBF1EA] p-4 text-[#111111] sm:p-5">
      <div className="mx-auto w-full max-w-xl rounded-md border border-[#111111] bg-white">
        {/* Branded Header */}
        <div
          className="flex items-center justify-between gap-3 border-b border-[#111111] px-5 py-3.5"
          style={{ borderTop: `4px solid ${activeColor}` }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {brandLogoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={brandLogoUrl}
                alt={brandName}
                className="h-7 w-auto max-w-[130px] object-contain"
              />
            ) : (
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-[#111111] text-xs font-bold text-white"
                style={{ backgroundColor: activeColor }}
              >
                {brandName.slice(0, 1).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-[#111111]">
                {brandName}
              </div>
              <div className="text-[11px] font-medium text-[#555555]">
                Free AI Search Readiness Check
              </div>
            </div>
          </div>

          {result && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-[#111111] bg-[#FAF0E8] px-2.5 py-1 text-xs font-semibold text-[#111111] hover:bg-[#111111] hover:text-[#FBF1EA] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>New Scan</span>
            </button>
          )}
        </div>

        <div className="p-5">
          {!result ? (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="widget-url"
                  className="block text-xs font-semibold text-[#111111] mb-1"
                >
                  Website URL
                </label>
                <div className="relative">
                  <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#555555]" />
                  <input
                    id="widget-url"
                    type="text"
                    required
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://yourcompany.com"
                    disabled={loading}
                    className="h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8] pl-9 pr-3 font-mono text-sm text-[#111111] placeholder:text-[#666666] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="widget-email"
                    className="block text-xs font-semibold text-[#111111] mb-1"
                  >
                    Work Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#555555]" />
                    <input
                      id="widget-email"
                      type="email"
                      required
                      value={prospectEmail}
                      onChange={(e) => setProspectEmail(e.target.value)}
                      placeholder="you@company.com"
                      disabled={loading}
                      className="h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8] pl-9 pr-3 text-sm text-[#111111] placeholder:text-[#666666] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="widget-name"
                    className="block text-xs font-semibold text-[#111111] mb-1"
                  >
                    Name <span className="text-[#555555] font-normal">(optional)</span>
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#555555]" />
                    <input
                      id="widget-name"
                      type="text"
                      maxLength={120}
                      value={prospectName}
                      onChange={(e) => setProspectName(e.target.value)}
                      placeholder="Alex Rivera"
                      disabled={loading}
                      className="h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8] pl-9 pr-3 text-sm text-[#111111] placeholder:text-[#666666] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {error && (
                <div className="rounded-md border border-[#111111] bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-md border border-[#111111] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                style={{ backgroundColor: activeColor }}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Scanning AI Search Readiness...</span>
                  </>
                ) : (
                  <span>Get Instant GEO Score</span>
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Score + Domain Summary */}
              <div className="flex flex-col items-center gap-4 rounded-md border border-[#111111] bg-[#FAF0E8] p-4 sm:flex-row sm:justify-between">
                <div className="text-center sm:text-left">
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                    Audit Complete
                  </div>
                  <h2 className="mt-0.5 font-mono text-base font-bold text-[#111111]">
                    {result.audit.domain}
                  </h2>
                  {result.reportUrl && (
                    <a
                      href={result.reportUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-[#111111] px-3.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                      style={{ backgroundColor: activeColor }}
                    >
                      <span>View Full Report</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
                <OverallScoreGauge
                  score={result.audit.overallScore}
                  size={104}
                  accentColor={activeColor}
                />
              </div>

              {/* 4 Category Bars */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CATEGORY_META.map((cat) => {
                  const raw = result.audit.categoryScores?.[cat.key] ?? 0;
                  const val = Math.max(0, Math.min(25, Math.round(raw)));
                  const pct = Math.round((val / 25) * 100);
                  const band = getScoreBand(val, 25);

                  return (
                    <div
                      key={cat.key}
                      className="rounded-md border border-[#111111] bg-[#FAF0E8] p-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#111111] truncate">
                          {cat.label}
                        </span>
                        <span className="font-mono font-bold tabular-nums text-[#111111] shrink-0">
                          {val}/25
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-sm border border-[#111111]/20 bg-white">
                        <div
                          className={`h-full rounded-sm ${band.bar}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Top 3 Gaps */}
              {result.audit.findings.length > 0 && (
                <div className="space-y-2">
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                    Top Priority Findings
                  </div>
                  <div className="divide-y divide-[#111111]/15 rounded-md border border-[#111111] bg-white">
                    {result.audit.findings.slice(0, 3).map((finding) => (
                      <div
                        key={finding.id}
                        className="flex items-center justify-between gap-2 px-3 py-2"
                      >
                        <span className="truncate text-xs font-semibold text-[#111111]">
                          {finding.title}
                        </span>
                        <GapSeverityBadge severity={finding.severity} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {!isWhiteLabel && (
        <div className="mt-3 text-center text-[11px] text-[#555555]">
          Powered by{" "}
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#111111] hover:text-[#A8382B] transition-colors"
          >
            GEO Audit Studio
          </a>
        </div>
      )}
    </div>
  );
}
