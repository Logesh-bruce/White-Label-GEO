import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

export function ToolPitchBanner() {
  return (
    <div className="rounded-xl border border-indigo-500/30 bg-slate-900/90 p-6 sm:p-7">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-xl space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-400">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Agency Pitch Ready</span>
          </div>
          <p className="text-base font-semibold text-white sm:text-lg">
            Want to turn this into a branded client pitch? Generate a full
            100-point White-Label GEO Pitch Report &rarr;
          </p>
        </div>
        <div className="flex flex-col gap-2.5 sm:flex-row shrink-0">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <span>Run Full 100-Point Audit</span>
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
          >
            <span>Create Agency Workspace</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
