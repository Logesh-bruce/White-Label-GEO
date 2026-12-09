import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ShieldAlert,
} from "lucide-react";
import { db } from "@/db";
import { audits, organizations, type AuditFinding } from "@/db/schema";
import {
  CategoryScoreGrid,
  OverallScoreGauge,
} from "@/components/ScoreGauge";
import { CrawlerMatrix } from "@/components/CrawlerMatrix";
import { PrintReportButton } from "@/components/PrintReportButton";
import { ReportTrackerBeacon } from "@/components/ReportTrackerBeacon";
import { VerifyProofCard } from "@/components/VerifyProofCard";

function ReportFindingBadge({
  severity,
}: {
  severity: AuditFinding["severity"];
}) {
  if (severity === "critical") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-rose-100 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-rose-900 print:border-rose-300 print:bg-rose-50 print:text-rose-800">
        <ShieldAlert className="h-3 w-3" />
        Critical
      </span>
    );
  }
  if (severity === "warning") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-[#F7B928] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#111111] print:border-amber-300 print:bg-amber-50 print:text-amber-800">
        <AlertTriangle className="h-3 w-3" />
        Warning
      </span>
    );
  }
  if (severity === "pass") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-emerald-900 print:border-emerald-300 print:bg-emerald-50 print:text-emerald-800">
        <CheckCircle2 className="h-3 w-3" />
        Pass
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-sm border border-[#111111] bg-[#FAF0E8] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#111111] print:border-slate-300 print:bg-slate-100 print:text-slate-700">
      Info
    </span>
  );
}

async function ReportContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (!process.env.DATABASE_URL) {
    notFound();
  }

  const [row] = await db
    .select({
      audit: audits,
      org: organizations,
    })
    .from(audits)
    .leftJoin(organizations, eq(audits.orgId, organizations.id))
    .where(eq(audits.publicSlug, slug))
    .limit(1);

  if (!row) {
    notFound();
  }

  const { audit, org } = row;
  const isWhiteLabel =
    org?.planTier === "AGENCY" || org?.planTier === "AGENCY_PRO";

  const accentColor =
    isWhiteLabel && org?.brandColor ? org.brandColor : "#A8382B";
  const agencyDisplayName =
    isWhiteLabel && (org?.brandName || org?.name)
      ? org.brandName || org.name
      : "AI Search Readiness Audit";

  return (
    <div className="print-sheet min-h-screen bg-[#FBF1EA] text-[#111111]">
      <ReportTrackerBeacon slug={slug} />
      {/* Crisp Editorial Masthead */}
      <header
        className="print-card border-b border-[#111111] bg-white print:border-slate-300"
        style={{ borderTop: `4px solid ${accentColor}` }}
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            {isWhiteLabel && org?.brandLogoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={org.brandLogoUrl}
                alt={agencyDisplayName}
                className="h-9 w-auto max-w-[160px] object-contain"
              />
            ) : (
              <span
                className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#111111] text-sm font-bold text-white"
                style={{ backgroundColor: accentColor }}
              >
                {agencyDisplayName.slice(0, 1).toUpperCase()}
              </span>
            )}
            <div>
              <div className="font-display text-lg font-bold tracking-tight text-[#111111] print-text-dark">
                {agencyDisplayName}
              </div>
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#555555] print-text-muted">
                Generative Engine Optimization (GEO) Brief
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <PrintReportButton />
            {isWhiteLabel && org?.brandCtaText && org?.brandCtaUrl && (
              <a
                href={org.brandCtaUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-report-cta="true"
                className="no-print inline-flex items-center gap-1.5 rounded-md border border-[#111111] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: accentColor }}
              >
                <span>{org.brandCtaText}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 print:space-y-6 print:py-4">
        {/* Clean Metadata Bar + Balanced 2-Column Executive Summary */}
        <section className="print-card overflow-hidden rounded-md border border-[#111111] bg-white print:border-slate-300">
          <div className="print-surface grid grid-cols-1 divide-y divide-[#111111] border-b border-[#111111] bg-[#FAF0E8] sm:grid-cols-3 sm:divide-x sm:divide-y-0 print:divide-slate-300 print:border-slate-300">
            <div className="px-5 py-3">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
                Target Domain
              </div>
              <div className="mt-0.5 font-mono text-xs font-bold text-[#111111] print-text-dark truncate">
                {audit.domain}
              </div>
            </div>
            <div className="px-5 py-3">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
                Audited Date
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[#111111] print-text-dark">
                {new Date(audit.createdAt).toLocaleDateString()}
              </div>
            </div>
            <div className="px-5 py-3">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
                Pages Analyzed
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[#111111] print-text-dark">
                {audit.pagesScanned} priority pages
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12 md:items-center">
            <div className="space-y-2.5 md:col-span-8">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#A8382B] print:text-[#A8382B]">
                Executive Readiness Summary
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-[#111111] print-text-dark sm:text-4xl">
                {audit.domain}
              </h1>
              <p className="font-mono text-xs text-[#555555] print-text-muted break-all">
                {audit.targetUrl}
              </p>
              <p className="pt-1 text-xs leading-relaxed text-[#333333] print-text-dark">
                Diagnostic assessment of AI crawler accessibility, structured
                entity schema, answer-capsule clarity, and citation readiness
                across leading generative search engines.
              </p>
            </div>
            <div className="print-surface flex justify-center rounded-md border border-[#111111] bg-[#FAF0E8] p-4 md:col-span-4 print:border-slate-300">
              <OverallScoreGauge
                score={audit.overallScore}
                accentColor={isWhiteLabel ? accentColor : undefined}
              />
            </div>
          </div>
        </section>

        {audit.diffSummaryJson && (
          <VerifyProofCard diff={audit.diffSummaryJson} />
        )}

        {/* 4 Category Scores */}
        <section className="space-y-3 print:break-inside-avoid">
          <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
            AI Search Readiness Pillars (0–25 each)
          </h2>
          <CategoryScoreGrid scores={audit.categoryScoresJson} />
        </section>

        {/* Crawler Matrix */}
        <section className="space-y-3 print:break-inside-avoid">
          <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
            AI Crawler Access Matrix
          </h2>
          <CrawlerMatrix crawlers={audit.crawlerStatusJson} />
        </section>

        {/* Live Citation Results (if present) */}
        {audit.citationResultsJson && audit.citationResultsJson.length > 0 && (
          <section className="space-y-3 print:break-inside-avoid">
            <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
              Live AI Citation Results
            </h2>
            <div className="print-card overflow-hidden rounded-md border border-[#111111] bg-white print:border-slate-300">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#111111] bg-[#111111] font-mono uppercase tracking-wider text-[#FBF1EA] print:bg-slate-100 print:border-slate-300 print:text-[#111111]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Query</th>
                      <th className="px-4 py-2.5 font-semibold">Engine</th>
                      <th className="px-4 py-2.5 font-semibold">Cited</th>
                      <th className="px-4 py-2.5 font-semibold">Sources</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#111111]/15 print:divide-slate-200">
                    {audit.citationResultsJson.map((c, idx) => (
                      <tr key={`${c.query}-${idx}`}>
                        <td className="px-4 py-2.5 font-semibold text-[#111111] print-text-dark">
                          {c.query}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[#555555] print-text-muted">
                          {c.engine}
                        </td>
                        <td className="px-4 py-2.5">
                          {c.cited ? (
                            <span className="inline-flex items-center rounded-sm border border-[#111111] bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-emerald-900 print:border-emerald-300 print:bg-emerald-50 print:text-emerald-700">
                              Cited{c.position ? ` (#${c.position})` : ""}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-sm border border-[#111111] bg-[#FAF0E8] px-2 py-0.5 text-[11px] font-semibold text-[#555555] print:border-slate-300 print:bg-slate-100 print:text-slate-600">
                              Not cited
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[#555555] print-text-muted">
                          {c.sources && c.sources.length > 0
                            ? c.sources.slice(0, 3).join(", ")
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* Findings */}
        <section className="space-y-3">
          <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555] print-text-muted">
            Detailed Technical Findings{" "}
            <span className="font-mono tabular-nums text-[#111111]">
              ({audit.findingsJson.length})
            </span>
          </h2>
          <div className="space-y-3">
            {audit.findingsJson.map((finding) => (
              <div
                key={finding.id}
                className="print-card rounded-md border border-[#111111] bg-white p-4 print:border-slate-300"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <ReportFindingBadge severity={finding.severity} />
                    <span className="text-sm font-bold text-[#111111] print-text-dark">
                      {finding.title}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#555555] print-text-muted">
                    {finding.category}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#333333] print-text-dark">
                  {finding.description}
                </p>
                {finding.recommendation && (
                  <p className="mt-2 text-xs text-[#555555] print-text-muted">
                    <span className="font-bold text-[#111111] print-text-dark">
                      Recommendation:{" "}
                    </span>
                    {finding.recommendation}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* White-label CTA Footer vs Platform Attribution */}
        {isWhiteLabel ? (
          org?.brandCtaText && org?.brandCtaUrl ? (
            <footer className="print-card rounded-md border border-[#111111] bg-white p-6 text-center print:border-slate-300">
              <p className="font-display text-lg font-bold text-[#111111] print-text-dark">
                Ready to improve {audit.domain}&apos;s AI search visibility?
              </p>
              <a
                href={org.brandCtaUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-report-cta="true"
                className="no-print mt-3 inline-flex items-center gap-1.5 rounded-md border border-[#111111] px-5 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: accentColor }}
              >
                <span>{org.brandCtaText}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <p className="hidden print:block mt-1 font-mono text-xs text-slate-600">
                {org.brandCtaText}: {org.brandCtaUrl}
              </p>
            </footer>
          ) : null
        ) : (
          <footer className="border-t border-[#111111]/20 pt-6 text-center text-xs text-[#555555] print:border-slate-200 print-text-muted">
            <Link
              href="/"
              className="font-semibold hover:text-[#A8382B] print:text-slate-700 transition-colors"
            >
              AI Search Readiness Audit powered by GEO Audit Studio — Scan your
              site free
            </Link>
          </footer>
        )}
      </main>
    </div>
  );
}

export default function PublicReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FBF1EA] text-sm text-[#555555]">
          Loading pitch report...
        </div>
      }
    >
      <ReportContent params={params} />
    </Suspense>
  );
}
