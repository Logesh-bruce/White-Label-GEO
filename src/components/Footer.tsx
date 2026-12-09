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

export function Footer() {
  return (
    <footer className="no-print border-t border-slate-800/80 bg-slate-950 py-10 text-xs text-slate-400">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2 space-y-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-white"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-600 text-white">
                <Radar className="h-3.5 w-3.5" />
              </span>
              <span>GEO Audit Studio</span>
            </Link>
            <p className="max-w-sm leading-relaxed text-slate-400">
              White-label Generative Engine Optimization platform for agencies.
              Audit AI crawler permissions, entity schema, and answer citability
              in seconds.
            </p>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Free GEO Tools
            </h3>
            <ul className="mt-3 space-y-2">
              {TOOL_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="hover:text-slate-100 transition-colors"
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
            <ul className="mt-3 space-y-2">
              <li>
                <Link href="/" className="hover:text-slate-100 transition-colors">
                  100-Point GEO Scanner
                </Link>
              </li>
              <li>
                <Link
                  href="/signup"
                  className="hover:text-slate-100 transition-colors"
                >
                  Create Agency Workspace
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  className="hover:text-slate-100 transition-colors"
                >
                  Log in
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="hover:text-slate-100 transition-colors"
                >
                  Privacy Notice
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-slate-800/80 pt-6 sm:flex-row sm:items-center text-slate-500">
          <span>
            GEO Audit Studio — White-Label AI Search Readiness Platform
          </span>
          <span>Built for SEO &amp; AI Search Agencies</span>
        </div>
      </div>
    </footer>
  );
}
