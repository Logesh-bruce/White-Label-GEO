import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Calculator,
  Code2,
  FileText,
  Sparkles,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { JsonLdScript } from "@/components/JsonLdScript";
import { ToolPitchBanner } from "@/components/ToolPitchBanner";

export const metadata: Metadata = {
  title: "Free GEO Tools for Agencies — llms.txt, AI Bots, Schema & Citability",
  description:
    "Five free Generative Engine Optimization tools for SEO and AI search agencies: llms.txt generator, AI bot access checker, JSON-LD schema checker, AI citability grader, and GEO ROI calculator.",
  openGraph: {
    title: "Free GEO Tools Hub — GEO Audit Studio",
    description:
      "Inspect AI crawler access, generate /llms.txt, validate JSON-LD entity schema, grade content citability, and model agency GEO retainer revenue.",
    type: "website",
  },
};

const TOOLS = [
  {
    href: "/tools/llms-txt-generator",
    title: "llms.txt Generator",
    badge: "Discovery",
    description:
      "Crawl any domain and generate a clean, spec-compliant /llms.txt file for ChatGPT, Claude, and Perplexity.",
    valueProp: "Ready-to-deploy Markdown with Copy & Download",
    icon: FileText,
  },
  {
    href: "/tools/ai-bot-checker",
    title: "AI Bot Access Checker",
    badge: "Crawlers",
    description:
      "Inspect robots.txt permissions for GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended, and CCBot.",
    valueProp: "0–25 crawler score + copy-paste robots.txt fix",
    icon: Bot,
  },
  {
    href: "/tools/schema-checker",
    title: "JSON-LD Schema Checker",
    badge: "Entities",
    description:
      "Extract live JSON-LD blocks, inspect detected @types and sameAs links, and flag missing Organization or FAQPage markup.",
    valueProp: "Live schema parser + ready-to-paste JSON-LD fix",
    icon: Code2,
  },
  {
    href: "/tools/citability-grader",
    title: "AI Citability Grader",
    badge: "Content",
    description:
      "Analyze any live URL or pasted article text for 40–60 word direct answers, 130–170 word passages, stats, and citations.",
    valueProp: "Dual-mode URL & text grader with 0–25 score",
    icon: Sparkles,
  },
  {
    href: "/tools/geo-roi-calculator",
    title: "Agency GEO ROI Calculator",
    badge: "Revenue",
    description:
      "Model monthly and annual recurring agency revenue from packaging GEO audits into $500–$3,000/mo client retainers.",
    valueProp: "See how 1 closed client pays for Agency 10x+ over",
    icon: Calculator,
  },
];

const HUB_FAQS = [
  {
    question: "Are these GEO mini-tools free to use?",
    answer:
      "Yes. All five GEO mini-tools are free to run without creating an account. Live website tools allow up to 15 runs per hour, and the ROI calculator runs instantaneously in your browser.",
  },
  {
    question: "How do the free tools connect to the 100-point GEO audit?",
    answer:
      "Each mini-tool inspects a specific pillar of Generative Engine Optimization. When you are ready to pitch a prospect, run a full 100-point audit on the homepage or create an agency workspace for white-label PDF reports.",
  },
];

export default function ToolsHubPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <JsonLdScript
        name="Free GEO Tools Hub — GEO Audit Studio"
        description="Suite of five free Generative Engine Optimization tools for SEO agencies and marketers."
        url="https://geoaudit.studio/tools"
        faqs={HUB_FAQS}
      />
      <Navbar />

      <main className="flex-1 py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
              <span>Free Agency Utility Suite</span>
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Free Generative Engine Optimization (GEO) Tools
            </h1>
            <p className="mt-3 text-base leading-relaxed text-slate-400">
              Diagnose specific AI search bottlenecks in seconds—from{" "}
              <code className="font-mono text-slate-200">/llms.txt</code>{" "}
              generation and bot crawlability to JSON-LD entity graphs and
              content citability.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-6 hover:border-indigo-500/50 hover:bg-slate-900 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-slate-950 text-indigo-400 group-hover:border-indigo-500/30">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                        {tool.badge}
                      </span>
                    </div>
                    <h2 className="mt-4 text-lg font-semibold text-white group-hover:text-indigo-300 transition-colors">
                      {tool.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-400">
                      {tool.description}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-slate-800/80 pt-4 text-xs">
                    <span className="text-slate-300 font-medium">
                      {tool.valueProp}
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-indigo-400 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              );
            })}
          </div>

          <ToolPitchBanner />
        </div>
      </main>

      <Footer />
    </div>
  );
}
