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
          <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}
      </div>

      {result && scoreBand && (
        <div className="space-y-6">
          {/* Header Score */}
          <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                <Code2 className="h-4 w-4 text-indigo-400" />
                <span>Entity &amp; Schema Score</span>
              </div>
              <h2 className="mt-1 text-xl font-bold text-white">
                {result.domain}
              </h2>
              <p className="mt-0.5 text-xs font-mono text-slate-400 break-all">
                {result.targetUrl}
              </p>
            </div>

            <div className="text-right shrink-0">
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

          {/* Core Entity Coverage */}
          <div>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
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
                        ? "border-rose-500/30 bg-rose-500/10"
                        : "border-emerald-500/30 bg-emerald-500/10"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-white">
                        {entity}
                      </span>
                      {missing ? (
                        <AlertCircle className="h-4 w-4 text-rose-400" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      )}
                    </div>
                    <p
                      className={`mt-1 text-[11px] font-medium ${
                        missing ? "text-rose-300" : "text-emerald-300"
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
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Detected @type Values ({result.detectedTypes.length})
              </h3>
              {result.detectedTypes.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {result.detectedTypes.map((typeName) => (
                    <span
                      key={typeName}
                      className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 font-mono text-xs text-indigo-300"
                    >
                      {typeName}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-slate-400">
                  No JSON-LD <code className="font-mono">@type</code> values
                  detected on this page.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                sameAs Authority Links ({result.sameAsLinks.length})
              </h3>
              {result.sameAsLinks.length > 0 ? (
                <ul className="mt-3 space-y-1.5">
                  {result.sameAsLinks.map((link) => (
                    <li
                      key={link}
                      className="flex items-center gap-2 text-xs font-mono text-slate-300 break-all"
                    >
                      <Link2 className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                      <span>{link}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-400">
                  No <code className="font-mono">sameAs</code> entity links
                  found (Wikidata, LinkedIn, Crunchbase, GitHub).
                </p>
              )}
            </div>
          </div>

          {/* Extracted JSON-LD Blocks */}
          <div>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
              Extracted &lt;script type=&quot;application/ld+json&quot;&gt;
              Blocks ({result.blocks.length})
            </h3>
            {result.blocks.length > 0 ? (
              <div className="space-y-4">
                {result.blocks.map((block) => (
                  <div
                    key={block.index}
                    className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950"
                  >
                    <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-4 py-2">
                      <span className="font-mono text-xs text-slate-300">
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
                    <pre className="max-h-72 overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
                      {JSON.stringify(block.raw, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 text-sm text-slate-400">
                No valid JSON-LD script blocks were found on {result.targetUrl}.
              </div>
            )}
          </div>

          {/* Ready-to-Paste JSON-LD Fix */}
          {result.jsonLdFix && (
            <div className="overflow-hidden rounded-xl border border-indigo-500/30 bg-slate-950">
              <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-4 py-2.5">
                <span className="font-mono text-xs text-indigo-300">
                  Ready-to-Paste Organization + WebSite + FAQPage JSON-LD Fix
                </span>
                <CopyButton text={result.jsonLdFix} label="Copy JSON-LD Fix" />
              </div>
              <pre className="max-h-96 overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200 whitespace-pre-wrap">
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
