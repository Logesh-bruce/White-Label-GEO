"use client";

import { useState } from "react";
import { ArrowRight, Bot, Globe, Loader2 } from "lucide-react";
import { CrawlerMatrix } from "@/components/CrawlerMatrix";
import { getScoreBand } from "@/components/ScoreGauge";
import { CopyButton } from "@/components/tools/CopyButton";
import { ToolPitchBanner } from "@/components/ToolPitchBanner";
import type { AuditFinding, CrawlerStatusEntry } from "@/db/schema";

interface AiBotCheckerResponse {
  tool: "ai-bot-checker";
  domain: string;
  targetUrl: string;
  score: number;
  crawlerStatus: CrawlerStatusEntry[];
  robotsFix: string;
  findings: AuditFinding[];
}

export function AiBotCheckerClient() {
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiBotCheckerResponse | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError("Enter a domain or URL (e.g. https://example.com).");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/tools/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool: "ai-bot-checker", url: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Failed to check AI bot permissions.");
        return;
      }

      setResult(data as AiBotCheckerResponse);
    } catch {
      setError("Network error while checking AI crawler access.");
    } finally {
      setLoading(false);
    }
  };

  const scoreBand = result ? getScoreBand(result.score, 25) : null;

  return (
    <div className="space-y-8">
      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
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
                <span>Checking robots.txt...</span>
              </>
            ) : (
              <>
                <span>Check AI Bots</span>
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
      </div>

      {result && scoreBand && (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                <Bot className="h-4 w-4 text-indigo-400" />
                <span>AI Crawler Access Score</span>
              </div>
              <h2 className="mt-1 text-xl font-bold text-white">
                {result.domain}
              </h2>
              <p className="mt-0.5 text-xs font-mono text-slate-400 break-all">
                {result.targetUrl}
              </p>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="text-right">
                <div className="text-3xl font-bold tabular-nums text-white">
                  {Math.round(result.score)}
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
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
              AI Bot Permissions (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot,
              Google-Extended, CCBot)
            </h3>
            <CrawlerMatrix crawlers={result.crawlerStatus} />
          </div>

          {result.findings.length > 0 && (
            <div>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
                Crawler Findings
              </h3>
              <div className="space-y-3">
                {result.findings.map((finding) => (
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
                          Fix:{" "}
                        </span>
                        {finding.recommendation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.robotsFix && (
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
              <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-4 py-2.5">
                <span className="font-mono text-xs text-slate-300">
                  Recommended robots.txt Snippet
                </span>
                <CopyButton text={result.robotsFix} label="Copy robots.txt" />
              </div>
              <pre className="max-h-[380px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200 whitespace-pre-wrap">
                {result.robotsFix}
              </pre>
            </div>
          )}

          <ToolPitchBanner />
        </div>
      )}
    </div>
  );
}
