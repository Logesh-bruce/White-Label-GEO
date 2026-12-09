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
    <footer className="no-print border-t-2 border-[#111111] bg-[#111111] py-12 text-xs text-[#FBF1EA]/75">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3.5">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-sm font-bold tracking-tight text-[#FFFFFF]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#A8382B] text-white">
                <Radar className="h-3.5 w-3.5" />
              </span>
              <span>GEO Audit Studio</span>
            </Link>
            <p className="leading-relaxed text-[#FBF1EA]/75">
              White-label Generative Engine Optimization platform for agencies.
              Audit AI crawler permissions, entity schema, and answer citability
              in seconds.
            </p>
            <div className="inline-flex -rotate-1 items-center gap-2 rounded-md bg-[#F7B928] px-2.5 py-1 font-mono text-[11px] font-bold text-[#111111]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#111111]" />
              <span>GEO-ENGINE v2.4 · READY</span>
            </div>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#F7B928]">
              Free GEO Tools
            </h3>
            <ul className="mt-3.5 space-y-2.5">
              {TOOL_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-[#FBF1EA]/80 hover:text-[#FFFFFF] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#F7B928]">
              Platform
            </h3>
            <ul className="mt-3.5 space-y-2.5">
              {PLATFORM_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-[#FBF1EA]/80 hover:text-[#FFFFFF] transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#F7B928]">
              Scoring Pillars
            </h3>
            <ul className="mt-3.5 space-y-2.5 text-[#FBF1EA]/80">
              <li className="flex items-center justify-between gap-2">
                <span>AI Crawler Access</span>
                <span className="font-mono text-[11px] text-[#FBF1EA]/60 tabular-nums">
                  0–25
                </span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>LLM Discovery</span>
                <span className="font-mono text-[11px] text-[#FBF1EA]/60 tabular-nums">
                  0–25
                </span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>Entity &amp; Schema</span>
                <span className="font-mono text-[11px] text-[#FBF1EA]/60 tabular-nums">
                  0–25
                </span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>Answer Citability</span>
                <span className="font-mono text-[11px] text-[#FBF1EA]/60 tabular-nums">
                  0–25
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#FBF1EA]/15 pt-6 sm:flex-row sm:items-center text-[#FBF1EA]/60">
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
