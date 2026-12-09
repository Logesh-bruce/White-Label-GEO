import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { JsonLdScript } from "@/components/JsonLdScript";
import { HomeScannerClient } from "@/components/HomeScannerClient";

export const metadata: Metadata = {
  title: "GEO Audit Studio — White-Label AI Search Readiness & GEO Audit Tool",
  description:
    "Audit how ChatGPT, Claude, and Perplexity read any website. Inspect AI crawler access, llms.txt, JSON-LD entity schema, and answer citability in seconds.",
  openGraph: {
    title: "GEO Audit Studio — White-Label AI Search Readiness Platform",
    description:
      "Run a live 100-point Generative Engine Optimization audit and generate white-label client pitch reports.",
    type: "website",
  },
};

const HOME_FAQS = [
  {
    question: "What is Generative Engine Optimization (GEO)?",
    answer:
      "Generative Engine Optimization (GEO) is the practice of structuring technical signals, AI crawler permissions, entity JSON-LD markup, and answer-ready content so platforms like ChatGPT, Claude, and Perplexity accurately cite and recommend a brand.",
  },
  {
    question: "What does the 100-point GEO audit check?",
    answer:
      "The 100-point GEO audit scores four 25-point pillars: AI Crawler Access (robots.txt for GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot), LLM Discovery & Structure (llms.txt and semantic hierarchy), Entity & Schema Markup (Organization, WebSite, FAQPage JSON-LD), and Citability & Answer Density.",
  },
  {
    question: "Can agencies white-label the GEO audit reports?",
    answer:
      "Yes. Agency workspaces allow you to upload your own logo, set a custom brand accent color, add a custom pitch call-to-action, and share branded PDF-ready pitch links with prospects and clients.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <JsonLdScript
        name="GEO Audit Studio"
        description="White-label Generative Engine Optimization audit platform for inspecting AI crawler access, llms.txt discovery, JSON-LD entity schema, and answer citability."
        url="https://geoaudit.studio/"
        faqs={HOME_FAQS}
      />
      <Navbar />
      <HomeScannerClient />
      <Footer />
    </div>
  );
}
