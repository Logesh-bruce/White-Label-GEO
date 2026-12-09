"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Globe,
  Info,
  Loader2,
} from "lucide-react";
import { CopyButton } from "@/components/tools/CopyButton";
import { ToolPitchBanner } from "@/components/ToolPitchBanner";

interface LlmsTxtResponse {
  tool: "llms-txt";
  domain: string;
  targetUrl: string;
  llmsTxt: string;
  hasExistingLlmsTxt: boolean;
}

export function LlmsTxtGeneratorClient() {
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LlmsTxtResponse | null>(null);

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
        body: JSON.stringify({ tool: "llms-txt", url: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Failed to generate llms.txt.");
        return;
      }

      setResult(data as LlmsTxtResponse);
    } catch {
      setError("Network error while generating llms.txt.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!result?.llmsTxt) return;
    const blob = new Blob([result.llmsTxt], { type: "text/plain;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = "llms.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  };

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
                <span>Generating...</span>
              </>
            ) : (
              <>
                <span>Generate llms.txt</span>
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

      {result && (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-400" />
                <span className="text-sm font-semibold text-white">
                  {result.domain}
                </span>
                {result.hasExistingLlmsTxt ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" />
                    Existing /llms.txt Detected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-400">
                    <Info className="h-3 w-3" />
                    No /llms.txt Found — Draft Generated
                  </span>
                )}
              </div>
              <p className="text-xs font-mono text-slate-400 break-all">
                {result.targetUrl}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <CopyButton text={result.llmsTxt} label="Copy llms.txt" />
              <button
                type="button"
                onClick={handleDownload}
                disabled={!result.llmsTxt}
                className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download llms.txt</span>
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
            <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-4 py-2.5">
              <span className="font-mono text-xs text-slate-400">
                /llms.txt
              </span>
              <span className="text-[11px] text-slate-500">
                Deploy to root domain
              </span>
            </div>
            <pre className="max-h-[480px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200 whitespace-pre-wrap">
              {result.llmsTxt || "# No content generated."}
            </pre>
          </div>

          <ToolPitchBanner />
        </div>
      )}
    </div>
  );
}
