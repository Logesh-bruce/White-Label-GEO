import Link from "next/link";
import { Radar } from "lucide-react";

const TOOL_LINKS = [
  { href: "/tools", label: "All Free GEO Tools" },
  { href: "/tools/llms-txt-generator", label: "llms.txt Generator" },
  { href: "/tools/ai-bot-checker", label: "AI Bot Access Checker" },
  { href: "/tools/schema-checker", label: "JSON-LD Schema Checker" },
  { href: "/tools/citability-grader", label: "AI Citability Grader" },
  { href: "/tools/geo-roi-calculator", label: "Agency GEO ROI Calculator" },
];

const PLATFORM_LINKS = [
  { href: "/", label: "100-Point GEO Scanner" },
  { href: "/signup", label: "Create Agency Workspace" },
  { href: "/login", label: "Log in" },
  { href: "/privacy", label: "Privacy Notice" },
];

export function Footer() {
  return (
    <footer className="no-print border-t border-slate-800/80 bg-[#090d16] py-12 text-xs text-slate-400">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3.5">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-sm font-semibold tracking-tight text-white"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-600 text-white">
                <Radar className="h-3.5 w-3.5" />
              </span>
              <span>GEO Audit Studio</span>
            </Link>
            <p className="leading-relaxed text-slate-400">
              White-label Generative Engine Optimization platform for agencies.
              Audit AI crawler permissions, entity schema, and answer citability
              in seconds.
            </p>
            <div className="inline-flex items-center gap-2 rounded-md border border-slate-800/90 bg-[#0f1523] px-2.5 py-1 font-mono text-[11px] text-slate-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>GEO-ENGINE v2.4 · READY</span>
            </div>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Free GEO Tools
            </h3>
            <ul className="mt-3.5 space-y-2.5">
              {TOOL_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-slate-400 hover:text-slate-100 transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Platform
            </h3>
            <ul className="mt-3.5 space-y-2.5">
              {PLATFORM_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-slate-400 hover:text-slate-100 transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Scoring Pillars
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-slate-400">
              <li className="flex items-center justify-between gap-2">
                <span>AI Crawler Access</span>
                <span className="font-mono text-[11px] text-slate-500">0–25</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>LLM Discovery</span>
                <span className="font-mono text-[11px] text-slate-500">0–25</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>Entity &amp; Schema</span>
                <span className="font-mono text-[11px] text-slate-500">0–25</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>Answer Citability</span>
                <span className="font-mono text-[11px] text-slate-500">0–25</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-800/80 pt-6 sm:flex-row sm:items-center text-slate-500">
          <span>
            GEO Audit Studio — White-Label AI Search Readiness Platform
          </span>
          <span className="font-mono text-[11px]">
            Built for SEO &amp; AI Search Agencies
          </span>
        </div>
      </div>
    </footer>
  );
}
