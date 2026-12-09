import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { JsonLdScript } from "@/components/JsonLdScript";
import { AiBotCheckerClient } from "@/components/tools/AiBotCheckerClient";

export const metadata: Metadata = {
  title: "Free AI Bot Access Checker (GPTBot, ClaudeBot, PerplexityBot)",
  description:
    "Check whether GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended, and CCBot are allowed or blocked in any site's robots.txt.",
  openGraph: {
    title: "AI Bot Access Checker — GEO Audit Studio",
    description:
      "Inspect robots.txt AI crawler permissions, get a 0–25 access score, and copy a ready-to-deploy robots.txt fix.",
    type: "website",
  },
};

const AI_BOT_FAQS = [
  {
    question: "Which AI crawlers does this tool check?",
    answer:
      "It inspects robots.txt directives for GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended, and CCBot.",
  },
  {
    question: "Why does blocking OAI-SearchBot or PerplexityBot hurt visibility?",
    answer:
      "Search-focused AI bots retrieve live web pages to answer user prompts with citations. Blocking them prevents your client's domain from appearing in ChatGPT Search and Perplexity answers.",
  },
];

export default function AiBotCheckerPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <JsonLdScript
        name="AI Bot Access Checker — GEO Audit Studio"
        description="Free tool to audit robots.txt permissions for GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended, and CCBot."
        url="https://geoaudit.studio/tools/ai-bot-checker"
        faqs={AI_BOT_FAQS}
      />
      <Navbar />

      <main className="flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 space-y-8">
          <div>
            <Link
              href="/tools"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>All Free GEO Tools</span>
            </Link>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              AI Bot Access Checker
            </h1>
            <p className="mt-3 text-base text-slate-400">
              Inspect <code className="font-mono text-slate-200">robots.txt</code>{" "}
              rules for{" "}
              <code className="font-mono text-slate-200">GPTBot</code>,{" "}
              <code className="font-mono text-slate-200">OAI-SearchBot</code>,{" "}
              <code className="font-mono text-slate-200">ClaudeBot</code>,{" "}
              <code className="font-mono text-slate-200">PerplexityBot</code>,{" "}
              <code className="font-mono text-slate-200">Google-Extended</code>,
              and <code className="font-mono text-slate-200">CCBot</code>.
            </p>
          </div>

          <AiBotCheckerClient />
        </div>
      </main>

      <Footer />
    </div>
  );
}
