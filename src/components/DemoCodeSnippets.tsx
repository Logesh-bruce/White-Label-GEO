"use client";

import { useState } from "react";
import { Check, Copy, FileCode2 } from "lucide-react";

export interface DemoSnippet {
  id: string;
  filename: string;
  label: string;
  description: string;
  content: string;
}

export function DemoCodeSnippets({ snippets }: { snippets: DemoSnippet[] }) {
  const [activeId, setActiveId] = useState(snippets[0]?.id ?? "");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeSnippet = snippets.find((s) => s.id === activeId) ?? snippets[0];

  const handleCopy = async (snippet: DemoSnippet) => {
    try {
      await navigator.clipboard.writeText(snippet.content);
      setCopiedId(snippet.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === snippet.id ? null : prev));
      }, 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  };

  if (!activeSnippet) return null;

  return (
    <div className="print-card overflow-hidden rounded-md border border-[#111111] bg-white print:border-slate-300">
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#111111] bg-[#FAF0E8] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {snippets.map((snippet) => {
            const isSelected = snippet.id === activeSnippet.id;
            return (
              <button
                key={snippet.id}
                type="button"
                onClick={() => setActiveId(snippet.id)}
                className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                  isSelected
                    ? "border-[#111111] bg-[#111111] text-[#FBF1EA]"
                    : "border-[#111111]/40 bg-white text-[#111111] hover:border-[#111111] hover:bg-[#FBF1EA]"
                }`}
              >
                <FileCode2 className="h-3 w-3" />
                <span>{snippet.filename}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => handleCopy(activeSnippet)}
          className="inline-flex items-center gap-1.5 rounded-sm border border-[#111111] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-[#111111] hover:bg-[#F7B928] transition-colors cursor-pointer"
        >
          {copiedId === activeSnippet.id ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-700" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy {activeSnippet.filename}</span>
            </>
          )}
        </button>
      </div>

      <div className="border-b border-[#111111]/15 bg-white px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#111111] print-text-dark">
            {activeSnippet.label}
          </span>
          <span className="font-mono text-[11px] text-[#555555] print-text-muted">
            {activeSnippet.filename}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-[#555555] print-text-muted">
          {activeSnippet.description}
        </p>
      </div>

      <pre className="overflow-x-auto bg-[#111111] p-4 font-mono text-xs leading-relaxed text-[#FBF1EA] print:bg-slate-50 print:text-[#111111]">
        <code>{activeSnippet.content}</code>
      </pre>
    </div>
  );
}
