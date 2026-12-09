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
      <div className="rounded-xl border-2 border-[#111111] bg-[#FFFFFF] p-6 shadow-[4px_4px_0px_#111111]">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52525B]" />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://yourclient.com"
              aria-label="Target website URL"
              disabled={loading}
              className="h-12 w-full rounded-lg border border-[#111111] bg-[#FAF0E8]/50 pl-10 pr-4 font-mono text-sm text-[#111111] placeholder:text-[#52525B]/60 focus:border-[#A8382B] focus:bg-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#A8382B] disabled:opacity-60"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#111111] bg-[#A8382B] px-6 text-sm font-semibold text-white hover:bg-[#8F2E23] disabled:cursor-not-allowed disabled:opacity-60 transition-colors cursor-pointer"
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
          <div className="mt-4 rounded-lg border border-rose-700 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            {error}
          </div>
        )}
      </div>

      {result && scoreBand && (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 rounded-xl border-2 border-[#111111] bg-[#FFFFFF] p-6 shadow-[4px_4px_0px_#111111] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A8382B]">
                <Bot className="h-4 w-4" />
                <span>AI Crawler Access Score</span>
              </div>
              <h2 className="mt-1 text-xl font-bold text-[#111111]">
                {result.domain}
              </h2>
              <p className="mt-0.5 text-xs font-mono text-[#52525B] break-all">
                {result.targetUrl}
              </p>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="text-right">
                <div className="text-3xl font-bold tabular-nums text-[#111111]">
                  {Math.round(result.score)}
                  <span className="text-base font-normal text-[#52525B]">
                    {" "}
                    / 25
                  </span>
                </div>
                <span
                  className={`mt-1 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${scoreBand.badge}`}
                >
                  {scoreBand.label}
                </span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#111111]">
              AI Bot Permissions (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot,
              Google-Extended, CCBot)
            </h3>
            <CrawlerMatrix crawlers={result.crawlerStatus} />
          </div>

          {result.findings.length > 0 && (
            <div>
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#111111]">
                Crawler Findings
              </h3>
              <div className="space-y-3">
                {result.findings.map((finding) => (
                  <div
                    key={finding.id}
                    className="rounded-lg border border-[#111111] bg-[#FFFFFF] p-4"
                  >
                    <div className="text-sm font-bold text-[#111111]">
                      {finding.title}
                    </div>
                    <p className="mt-1 text-sm text-[#111111]/85">
                      {finding.description}
                    </p>
                    {finding.recommendation && (
                      <p className="mt-2 text-xs text-[#52525B]">
                        <span className="font-semibold text-[#111111]">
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
            <div className="overflow-hidden rounded-xl border-2 border-[#111111] bg-[#111111] text-[#FBF1EA]">
              <div className="flex items-center justify-between border-b border-[#FBF1EA]/15 bg-[#18181B] px-4 py-2.5">
                <span className="font-mono text-xs font-semibold text-[#F7B928]">
                  Recommended robots.txt Snippet
                </span>
                <CopyButton text={result.robotsFix} label="Copy robots.txt" />
              </div>
              <pre className="max-h-[380px] overflow-auto p-4 font-mono text-xs leading-relaxed text-[#FBF1EA] whitespace-pre-wrap">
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
