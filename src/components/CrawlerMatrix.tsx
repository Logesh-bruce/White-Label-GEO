import { CheckCircle2, XCircle } from "lucide-react";
import type { CrawlerStatusEntry } from "@/db/schema";

export function CrawlerMatrix({
  crawlers,
}: {
  crawlers: CrawlerStatusEntry[];
}) {
  if (!crawlers || crawlers.length === 0) {
    return (
      <div className="print-card rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-400">
        No AI crawler directives detected.
      </div>
    );
  }

  return (
    <div className="print-card overflow-hidden rounded-lg border border-slate-800 bg-slate-900/60">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 bg-slate-900/90 text-xs uppercase tracking-wider text-slate-400 print:bg-slate-100 print:border-slate-300 print-text-muted">
            <tr>
              <th className="px-4 py-2.5 font-medium">AI Crawler</th>
              <th className="px-4 py-2.5 font-medium">Access Status</th>
              <th className="px-4 py-2.5 font-medium">Matched Rule</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 print:divide-slate-200">
            {crawlers.map((entry) => (
              <tr
                key={entry.crawler}
                className="hover:bg-slate-800/30 transition-colors"
              >
                <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-200 print-text-dark">
                  {entry.crawler}
                </td>
                <td className="px-4 py-2.5">
                  {entry.allowed ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-400 print:border-emerald-300 print:bg-emerald-50 print:text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Allowed
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-2.5 py-0.5 text-xs font-medium text-rose-400 print:border-rose-300 print:bg-rose-50 print:text-rose-700">
                      <XCircle className="h-3.5 w-3.5" />
                      Blocked
                    </span>
                  )}
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-slate-400 print-text-muted">
                  {entry.rule || "Default allow"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
