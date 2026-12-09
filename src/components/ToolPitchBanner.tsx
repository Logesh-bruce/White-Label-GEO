import Link from "next/link";
import { ArrowRight, Layers } from "lucide-react";

export function ToolPitchBanner() {
  return (
    <div className="rounded-xl border-2 border-[#111111] bg-[#FFFFFF] p-6 shadow-[4px_4px_0px_#111111] sm:p-7">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-xl space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded bg-[#F7B928] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
            <Layers className="h-3.5 w-3.5" />
            <span>Agency Pitch Ready</span>
          </div>
          <p className="text-base font-bold tracking-tight text-[#111111] sm:text-lg">
            Want to turn this into a branded client pitch? Generate a full
            100-point White-Label GEO Pitch Report &rarr;
          </p>
        </div>
        <div className="flex flex-col gap-2.5 sm:flex-row shrink-0">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#111111] bg-[#FAF0E8] px-4 py-2.5 text-sm font-semibold text-[#111111] hover:bg-[#FBF1EA] transition-colors"
          >
            <span>Run Full 100-Point Audit</span>
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#111111] bg-[#A8382B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#8F2E23] transition-colors"
          >
            <span>Create Agency Workspace</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
