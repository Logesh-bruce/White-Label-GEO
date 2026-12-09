"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Globe,
  Loader2,
  Sparkles,
} from "lucide-react";
import { getScoreBand } from "@/components/ScoreGauge";
import { ToolPitchBanner } from "@/components/ToolPitchBanner";
import type { AuditFinding } from "@/db/schema";

interface CitabilityUrlResponse {
  tool: "citability-url";
  domain: string;
  targetUrl: string;
  score: number;
  pagesScanned: number;
  findings: AuditFinding[];
}

interface CitabilityTextResponse {
  tool: "citability-text";
  wordCount: number;
  shortAnswerCount: number;
  selfContainedPassageCount: number;
  statsCount: number;
  statsPer1000Words: number;
  outboundCitationsCount: number;
  score: number;
  tips: string[];
}

type Mode = "url" | "text";

export function CitabilityGraderClient() {
  const [mode, setMode] = useState<Mode>("url");
  const [urlInput, setUrlInput] = useState("");
  const [textInput, setTextInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [urlResult, setUrlResult] = useState<CitabilityUrlResponse | null>(null);
  const [textResult, setTextResult] = useState<CitabilityTextResponse | null>(
    null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setUrlResult(null);
    setTextResult(null);

    if (mode === "url") {
      const trimmed = urlInput.trim();
      if (!trimmed) {
        setError("Enter a domain or URL (e.g. https://example.com).");
        return;
      }

      setLoading(true);
      try {
        const res = await fetch("/api/tools/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tool: "citability-url", url: trimmed }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data?.error || "Failed to grade URL citability.");
          return;
        }
        setUrlResult(data as CitabilityUrlResponse);
      } catch {
        setError("Network error while grading URL citability.");
      } finally {
        setLoading(false);
      }
      return;
    }

    const trimmedText = textInput.trim();
    if (trimmedText.length < 20) {
      setError("Paste at least 20 characters of article or page copy.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/tools/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool: "citability-text", text: trimmedText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Failed to grade text citability.");
        return;
      }
      setTextResult(data as CitabilityTextResponse);
    } catch {
      setError("Network error while grading text citability.");
    } finally {
      setLoading(false);
    }
  };

  const activeScore =
    mode === "url" ? urlResult?.score ?? null : textResult?.score ?? null;
  const scoreBand =
    activeScore !== null ? getScoreBand(activeScore, 25) : null;

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 space-y-5">
        {/* Mode Tabs */}
        <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("url");
              setError(null);
            }}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === "url"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Analyze URL</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("text");
              setError(null);
            }}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === "text"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Paste Article Text</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "url" ? (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://yourclient.com/blog/guide"
                  aria-label="Target URL"
                  disabled={loading}
                  className="h-12 w-full rounded-lg border border-slate-800 bg-slate-950 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-60"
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
                    <span>Grading URL...</span>
                  </>
                ) : (
                  <>
                    <span>Grade URL Citability</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={8}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Paste your article, landing page copy, or FAQ section here (separate paragraphs with blank lines)..."
                aria-label="Article text to grade"
                disabled={loading}
                className="w-full rounded-lg border border-slate-800 bg-slate-950 p-4 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-60"
              />
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs text-slate-500 tabular-nums">
                  {textInput.trim() ? textInput.trim().split(/\s+/).length : 0}{" "}
                  words
                </span>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-6 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Grading Copy...</span>
                    </>
                  ) : (
                    <>
                      <span>Grade Text Citability</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </form>

        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}
      </div>

      {/* URL Mode Results */}
      {mode === "url" && urlResult && scoreBand && (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                <Sparkles className="h-4 w-4 text-indigo-400" />
                <span>Citability &amp; Answer Density Score</span>
                <span>•</span>
                <span className="tabular-nums">
                  {urlResult.pagesScanned} pages scanned
                </span>
              </div>
              <h2 className="mt-1 text-xl font-bold text-white">
                {urlResult.domain}
              </h2>
              <p className="mt-0.5 text-xs font-mono text-slate-400 break-all">
                {urlResult.targetUrl}
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-3xl font-bold tabular-nums text-white">
                {Math.round(urlResult.score)}
                <span className="text-base font-normal text-slate-500">
                  {" "}
                  / 25
                </span>
              </div>
              <span
                className={`mt-1 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${scoreBand.badge}`}
              >
                {scoreBand.label}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Citability Findings &amp; Recommendations
            </h3>
            {urlResult.findings.map((finding) => (
              <div
                key={finding.id}
                className="rounded-lg border border-slate-800 bg-slate-900/60 p-4"
              >
                <div className="text-sm font-semibold text-white">
                  {finding.title}
                </div>
                <p className="mt-1 text-sm text-slate-300">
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
              </div>
            ))}
          </div>

          <ToolPitchBanner />
        </div>
      )}

      {/* Text Mode Results */}
      {mode === "text" && textResult && scoreBand && (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                <Sparkles className="h-4 w-4 text-indigo-400" />
                <span>Article Citability Score</span>
              </div>
              <h2 className="mt-1 text-xl font-bold text-white">
                {textResult.wordCount.toLocaleString()} Words Analyzed
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Evaluated for RAG chunking, direct-answer capsules, statistics,
                and citations.
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-3xl font-bold tabular-nums text-white">
                {Math.round(textResult.score)}
                <span className="text-base font-normal text-slate-500">
                  {" "}
                  / 25
                </span>
              </div>
              <span
                className={`mt-1 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${scoreBand.badge}`}
              >
                {scoreBand.label}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs font-medium text-slate-400">
                40–60 Word Direct Answers
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums text-white">
                {textResult.shortAnswerCount}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Target: 2–3+ quotable blocks
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs font-medium text-slate-400">
                130–170 Word Passages
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums text-white">
                {textResult.selfContainedPassageCount}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Target: 2+ self-contained chunks
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs font-medium text-slate-400">
                Stats / 1,000 Words
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums text-white">
                {textResult.statsPer1000Words}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {textResult.statsCount} verifiable figures detected
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs font-medium text-slate-400">
                Outbound Citations
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums text-white">
                {textResult.outboundCitationsCount}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Target: 3+ primary sources
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Concrete Improvement Tips
            </h3>
            <ul className="mt-3 space-y-2.5">
              {textResult.tips.map((tip, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm text-slate-200"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          <ToolPitchBanner />
        </div>
      )}
    </div>
  );
}
