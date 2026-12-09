import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { JsonLdScript } from "@/components/JsonLdScript";
import { GeoRoiCalculatorClient } from "@/components/tools/GeoRoiCalculatorClient";

export const metadata: Metadata = {
  title: "Agency GEO Retainer ROI Calculator — GEO Audit Studio",
  description:
    "Calculate projected monthly and annual agency revenue from packaging white-label GEO audits into $500–$3,000/mo client retainers.",
  openGraph: {
    title: "Agency GEO ROI Calculator — GEO Audit Studio",
    description:
      "Model your agency's recurring revenue from Generative Engine Optimization retainers and see how 1 closed client pays for the $79/mo Agency plan 10x+ over.",
    type: "website",
  },
};

const ROI_FAQS = [
  {
    question: "How much do agencies charge for monthly GEO retainers?",
    answer:
      "Most SEO and digital marketing agencies price Generative Engine Optimization retainers between $500 and $3,000 per month depending on site size, schema complexity, and content rewrite volume.",
  },
  {
    question: "How quickly does the $79/mo Agency plan pay for itself?",
    answer:
      "Closing a single $1,000/mo GEO retainer client pays for the $79/mo Agency subscription more than 12x over every month.",
  },
];

export default function GeoRoiCalculatorPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <JsonLdScript
        name="Agency GEO ROI Calculator — GEO Audit Studio"
        description="Interactive calculator for SEO agencies to project monthly and annual recurring revenue from GEO retainers."
        url="https://geoaudit.studio/tools/geo-roi-calculator"
        faqs={ROI_FAQS}
      />
      <Navbar />

      <main className="flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 space-y-8">
          <div>
            <Link
              href="/tools"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>All Free GEO Tools</span>
            </Link>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Agency GEO ROI Calculator
            </h1>
            <p className="mt-3 text-base text-slate-400">
              Model your projected monthly and annual recurring revenue from
              turning white-label GEO audits into high-margin client retainers.
            </p>
          </div>

          <GeoRoiCalculatorClient />
        </div>
      </main>

      <Footer />
    </div>
  );
}
