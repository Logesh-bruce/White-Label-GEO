import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { JsonLdScript } from "@/components/JsonLdScript";
import { LlmsTxtGeneratorClient } from "@/components/tools/LlmsTxtGeneratorClient";

export const metadata: Metadata = {
  title: "Free llms.txt Generator for AI Search & GEO — GEO Audit Studio",
  description:
    "Crawl any domain and generate a ready-to-deploy /llms.txt file so ChatGPT, Claude, and Perplexity discover your key pages accurately.",
  openGraph: {
    title: "Free llms.txt Generator — GEO Audit Studio",
    description:
      "Generate a clean, spec-compliant /llms.txt Markdown file for any website with one-click copy and download.",
    type: "website",
  },
};

const LLMS_TXT_FAQS = [
  {
    question: "What is an /llms.txt file?",
    answer:
      "An /llms.txt file is a Markdown document placed at the root of a website that gives AI assistants and LLM crawlers a structured index of the brand's most authoritative pages and summaries.",
  },
  {
    question: "Where should I deploy the generated llms.txt file?",
    answer:
      "Upload the downloaded llms.txt file to your website's root directory so it is publicly accessible at https://yourdomain.com/llms.txt with a 200 OK status.",
  },
];

export default function LlmsTxtGeneratorPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <JsonLdScript
        name="llms.txt Generator — GEO Audit Studio"
        description="Free tool to crawl a website and generate a ready-to-deploy /llms.txt file for AI search engines."
        url="https://geoaudit.studio/tools/llms-txt-generator"
        faqs={LLMS_TXT_FAQS}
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
              <code className="font-mono text-indigo-400">/llms.txt</code>{" "}
              Generator
            </h1>
            <p className="mt-3 text-base text-slate-400">
              Enter any client domain to crawl its core pages and generate a
              ready-to-deploy <code className="font-mono text-slate-200">/llms.txt</code>{" "}
              file for ChatGPT, Claude, and Perplexity.
            </p>
          </div>

          <LlmsTxtGeneratorClient />
        </div>
      </main>

      <Footer />
    </div>
  );
}
