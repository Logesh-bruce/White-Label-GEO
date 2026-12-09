import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { JsonLdScript } from "@/components/JsonLdScript";
import { SchemaCheckerClient } from "@/components/tools/SchemaCheckerClient";

export const metadata: Metadata = {
  title: "Free JSON-LD Schema Checker for AI Search — GEO Audit Studio",
  description:
    "Extract live JSON-LD script blocks from any URL, detect @types and sameAs links, flag missing Organization/WebSite/FAQPage schema, and copy a ready-to-paste fix.",
  openGraph: {
    title: "JSON-LD Schema Checker — GEO Audit Studio",
    description:
      "Validate entity schema markup for ChatGPT, Claude, and Perplexity with live JSON-LD extraction and copy-paste fixes.",
    type: "website",
  },
};

const SCHEMA_FAQS = [
  {
    question: "Which JSON-LD schema types matter most for GEO?",
    answer:
      "Organization, WebSite, and FAQPage—paired with authoritative sameAs links to Wikidata, LinkedIn, and Crunchbase—help AI engines disambiguate brand entities and extract verified answers.",
  },
  {
    question: "How do I deploy the generated JSON-LD fix?",
    answer:
      "Copy the generated JSON-LD script and paste it inside the <head> of your homepage or global layout template.",
  },
];

export default function SchemaCheckerPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <JsonLdScript
        name="JSON-LD Schema Checker — GEO Audit Studio"
        description="Free tool to extract JSON-LD blocks, verify Organization/WebSite/FAQPage/sameAs signals, and generate copy-paste entity schema fixes."
        url="https://geoaudit.studio/tools/schema-checker"
        faqs={SCHEMA_FAQS}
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
              JSON-LD Schema Checker
            </h1>
            <p className="mt-3 text-base text-slate-400">
              Extract all{" "}
              <code className="font-mono text-slate-200">
                &lt;script type=&quot;application/ld+json&quot;&gt;
              </code>{" "}
              blocks, verify{" "}
              <code className="font-mono text-slate-200">Organization</code>,{" "}
              <code className="font-mono text-slate-200">WebSite</code>,{" "}
              <code className="font-mono text-slate-200">FAQPage</code>, and{" "}
              <code className="font-mono text-slate-200">sameAs</code> links,
              and copy a ready-to-paste schema fix.
            </p>
          </div>

          <SchemaCheckerClient />
        </div>
      </main>

      <Footer />
    </div>
  );
}
