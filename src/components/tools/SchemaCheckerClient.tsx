"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Code2,
  Globe,
  Link2,
  Loader2,
} from "lucide-react";
import { getScoreBand } from "@/components/ScoreGauge";
import { CopyButton } from "@/components/tools/CopyButton";
import { ToolPitchBanner } from "@/components/ToolPitchBanner";
import type { JsonLdBlock } from "@/lib/geo-tools";
import type { AuditFinding } from "@/db/schema";

interface SchemaCheckerResponse {
  tool: "schema-checker";
  domain: string;
  targetUrl: string;
  score: number;
  blocks: JsonLdBlock[];
  detectedTypes: string[];
  sameAsLinks: string[];
  missingEntities: string[];
  jsonLdFix: string;
  findings: AuditFinding[];
}

const CORE_ENTITIES = ["Organization", "WebSite", "FAQPage", "sameAs"] as const;

export function SchemaCheckerClient() {
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SchemaCheckerResponse | null>(null);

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
        body: JSON.stringify({ tool: "schema-checker", url: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Failed to inspect JSON-LD schema.");
        return;
      }

      setResult(data as SchemaCheckerResponse);
    } catch {
      setError("Network error while extracting JSON-LD schema.");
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
                <span>Inspecting Schema...</span>
              </>
            ) : (
              <>
                <span>Check JSON-LD Schema</span>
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
          {/* Header Score */}
          <div className="flex flex-col gap-4 rounded-xl border-2 border-[#111111] bg-[#FFFFFF] p-6 shadow-[4px_4px_0px_#111111] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A8382B]">
                <Code2 className="h-4 w-4" />
                <span>Entity &amp; Schema Score</span>
              </div>
              <h2 className="mt-1 text-xl font-bold text-[#111111]">
                {result.domain}
              </h2>
              <p className="mt-0.5 text-xs font-mono text-[#52525B] break-all">
                {result.targetUrl}
              </p>
            </div>

            <div className="text-right shrink-0">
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

          {/* Core Entity Coverage */}
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#111111]">
              Core GEO Entity Flags
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {CORE_ENTITIES.map((entity) => {
                const missing = result.missingEntities.includes(entity);
                return (
                  <div
                    key={entity}
                    className={`rounded-lg border p-3.5 ${
                      missing
                        ? "border-rose-700 bg-rose-50"
                        : "border-emerald-700 bg-emerald-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#111111]">
                        {entity}
                      </span>
                      {missing ? (
                        <AlertCircle className="h-4 w-4 text-rose-700" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                      )}
                    </div>
                    <p
                      className={`mt-1 text-[11px] font-semibold ${
                        missing ? "text-rose-800" : "text-emerald-800"
                      }`}
                    >
                      {missing ? "Missing" : "Detected"}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Detected @types & sameAs */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#111111] bg-[#FFFFFF] p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                Detected @type Values ({result.detectedTypes.length})
              </h3>
              {result.detectedTypes.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {result.detectedTypes.map((typeName) => (
                    <span
                      key={typeName}
                      className="rounded-md border border-[#111111] bg-[#F7B928]/25 px-2.5 py-1 font-mono text-xs font-semibold text-[#111111]"
                    >
                      {typeName}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-[#52525B]">
                  No JSON-LD <code className="font-mono">@type</code> values
                  detected on this page.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#111111] bg-[#FFFFFF] p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                sameAs Authority Links ({result.sameAsLinks.length})
              </h3>
              {result.sameAsLinks.length > 0 ? (
                <ul className="mt-3 space-y-1.5">
                  {result.sameAsLinks.map((link) => (
                    <li
                      key={link}
                      className="flex items-center gap-2 text-xs font-mono text-[#111111] break-all"
                    >
                      <Link2 className="h-3.5 w-3.5 shrink-0 text-[#A8382B]" />
                      <span>{link}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-[#52525B]">
                  No <code className="font-mono">sameAs</code> entity links
                  found (Wikidata, LinkedIn, Crunchbase, GitHub).
                </p>
              )}
            </div>
          </div>

          {/* Extracted JSON-LD Blocks */}
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#111111]">
              Extracted &lt;script type=&quot;application/ld+json&quot;&gt;
              Blocks ({result.blocks.length})
            </h3>
            {result.blocks.length > 0 ? (
              <div className="space-y-4">
                {result.blocks.map((block) => (
                  <div
                    key={block.index}
                    className="overflow-hidden rounded-xl border-2 border-[#111111] bg-[#111111] text-[#FBF1EA]"
                  >
                    <div className="flex items-center justify-between border-b border-[#FBF1EA]/15 bg-[#18181B] px-4 py-2">
                      <span className="font-mono text-xs font-semibold text-[#F7B928]">
                        Block #{block.index + 1}
                        {block.types.length > 0
                          ? ` — ${block.types.join(", ")}`
                          : ""}
                      </span>
                      <CopyButton
                        text={JSON.stringify(block.raw, null, 2)}
                        label="Copy Block"
                      />
                    </div>
                    <pre className="max-h-72 overflow-auto p-4 font-mono text-xs leading-relaxed text-[#FBF1EA]">
                      {JSON.stringify(block.raw, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-[#111111] bg-[#FFFFFF] p-5 text-sm text-[#52525B]">
                No valid JSON-LD script blocks were found on {result.targetUrl}.
              </div>
            )}
          </div>

          {/* Ready-to-Paste JSON-LD Fix */}
          {result.jsonLdFix && (
            <div className="overflow-hidden rounded-xl border-2 border-[#111111] bg-[#111111] text-[#FBF1EA]">
              <div className="flex items-center justify-between border-b border-[#FBF1EA]/15 bg-[#18181B] px-4 py-2.5">
                <span className="font-mono text-xs font-semibold text-[#F7B928]">
                  Ready-to-Paste Organization + WebSite + FAQPage JSON-LD Fix
                </span>
                <CopyButton text={result.jsonLdFix} label="Copy JSON-LD Fix" />
              </div>
              <pre className="max-h-96 overflow-auto p-4 font-mono text-xs leading-relaxed text-[#FBF1EA] whitespace-pre-wrap">
                {result.jsonLdFix}
              </pre>
            </div>
          )}

          <ToolPitchBanner />
        </div>
      )}
    </div>
  );
}
