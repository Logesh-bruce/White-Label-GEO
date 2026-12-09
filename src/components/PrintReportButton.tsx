"use client";

import { Printer } from "lucide-react";

export function PrintReportButton({
  className = "",
}: {
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={`no-print inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-800 hover:border-slate-600 transition-colors cursor-pointer ${className}`}
    >
      <Printer className="h-3.5 w-3.5" />
      <span>Save as PDF / Print</span>
    </button>
  );
}
