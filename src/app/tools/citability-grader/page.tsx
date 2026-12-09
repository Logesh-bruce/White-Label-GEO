import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { JsonLdScript } from "@/components/JsonLdScript";
import { CitabilityGraderClient } from "@/components/tools/CitabilityGraderClient";

export const metadata: Metadata = {
  title: "Free AI Citability Grader (URL & Text) — GEO Audit Studio",
  description:
    "Grade any live URL or pasted article text on a 0–25 AI citability scale: 40–60 word direct answers, 130–170 word passages, statistical density, and outbound citations.",
  openGraph: {
    title: "AI Citability Grader — GEO Audit Studio",
    description:
      "Measure how easily ChatGPT, Claude, and Perplexity can extract and cite your content.",
    type: "website",
  },
};

const CITABILITY_FAQS = [
  {
    question: "Why do 40–60 word direct answers and 130–170 word passages matter?",
    answer:
      "Retrieval-augmented generation (RAG) systems extract self-contained chunks. Concise 40–60 word answers directly below headings and 130–170 word standalone passages maximize accurate citation.",
  },
  {
    question: "Can I test draft copy before publishing?",
    answer:
      "Yes. Switch to the Paste Article Text tab to grade unpublished drafts and get instant improvement tips.",
  },
];

export default function CitabilityGraderPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <JsonLdScript
        name="AI Citability Grader — GEO Audit Studio"
        description="Dual-mode URL and text analyzer scoring AI answer citability from 0 to 25."
        url="https://geoaudit.studio/tools/citability-grader"
        faqs={CITABILITY_FAQS}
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
              AI Citability Grader
            </h1>
            <p className="mt-3 text-base text-slate-400">
              Analyze a live URL or paste draft article text to measure 40–60
              word direct answers, 130–170 word RAG passages, statistical
              density per 1,000 words, and outbound citations.
            </p>
          </div>

          <CitabilityGraderClient />
        </div>
      </main>

      <Footer />
    </div>
  );
}
