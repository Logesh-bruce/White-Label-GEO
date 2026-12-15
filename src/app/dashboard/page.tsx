"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Crosshair,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Quote,
  Settings,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { getScoreBand } from "@/components/ScoreGauge";
import type { Audit, Organization, PlanTier } from "@/db/schema";
import type { PlanLimits, UsageQuotaSnapshot } from "@/lib/quotas";

interface DashboardData {
  audits: Audit[];
  org: Organization;
  quota: UsageQuotaSnapshot;
  limits: PlanLimits;
}

function QuotaBar({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number;
}) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const isNearLimit = limit > 0 && pct >= 85;

  return (
    <div className="rounded-md border border-[#111111] bg-white p-4">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#111111]">{label}</span>
        <span className="font-mono font-bold tabular-nums text-[#111111]">
          {limit === 0 ? "Locked on Free" : `${used} / ${limit}`}
        </span>
      </div>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-sm border border-[#111111]/30 bg-[#FAF0E8]">
        <div
          className={`h-full transition-all ${
            limit === 0
              ? "bg-[#111111]/20"
              : isNearLimit
              ? "bg-[#F7B928]"
              : "bg-[#A8382B]"
          }`}
          style={{ width: `${limit === 0 ? 0 : pct}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-[#555555]">
        <span>{limit === 0 ? "Upgrade to unlock" : "Monthly allowance"}</span>
        <span className="font-mono font-semibold tabular-nums text-[#111111]">
          {limit === 0 ? "0%" : `${pct}%`}
        </span>
      </div>
    </div>
  );
}

function PlanBadge({ planTier }: { planTier: PlanTier }) {
  const styles: Record<PlanTier, string> = {
    FREE_TEASER: "border-[#111111] bg-[#FAF0E8] text-[#111111]",
    SOLO: "border-[#111111] bg-[#F7B928] text-[#111111]",
    AGENCY: "border-[#111111] bg-[#A8382B] text-white",
    AGENCY_PRO: "border-[#111111] bg-[#111111] text-[#F7B928]",
  };

  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider ${
        styles[planTier] ?? styles.FREE_TEASER
      }`}
    >
      {planTier.replace("_", " ")}
    </span>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [scanUrl, setScanUrl] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/audits", { cache: "no-store" });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          if (active) setError(json?.error || "Failed to load workspace.");
          return;
        }
        if (active) setData(json);
      } catch {
        if (active) setError("Network error loading workspace.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [router]);

  const handleQuickScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = scanUrl.trim();
    if (!trimmed) {
      setScanError("Enter a valid URL (e.g. https://client.com).");
      return;
    }
    setScanning(true);
    setScanError(null);

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setScanError(json?.error || "Audit failed.");
        return;
      }
      if (json?.audit?.id) {
        router.push(`/dashboard/audits/${json.audit.id}`);
      }
    } catch {
      setScanError("Network error while running audit.");
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF1EA] text-[#111111]">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 space-y-8">
        {loading ? (
          <div className="flex items-center justify-center py-24 text-sm text-[#555555]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#A8382B]" />
            Loading agency workspace...
          </div>
        ) : error ? (
          <div className="rounded-md border border-[#111111] bg-rose-50 p-4 text-sm font-medium text-rose-800">
            {error}
          </div>
        ) : data ? (
          <>
            {/* Workspace Header */}
            <div className="flex flex-col gap-4 border-b border-[#111111] pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#A8382B]">
                  Agency Workspace
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <h1 className="font-display text-3xl font-bold tracking-tight text-[#111111]">
                    {data.org.name}
                  </h1>
                  <PlanBadge planTier={data.org.planTier} />
                </div>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#555555]">
                  <span>
                    Billing period:{" "}
                    <span className="font-mono font-semibold tabular-nums text-[#111111]">
                      {data.quota.billingPeriod}
                    </span>
                  </span>
                  <span className="text-[#111111]/30">/</span>
                  <span className="tabular-nums">
                    Max{" "}
                    <span className="font-mono font-semibold text-[#111111]">
                      {data.limits.maxPagesPerAudit}
                    </span>{" "}
                    pages per audit
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/dashboard/citations"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-[#F7B928] px-3 py-2 text-xs font-semibold text-[#111111] hover:bg-[#F7B928]/80 transition-colors"
                >
                  <Quote className="h-3.5 w-3.5 text-[#111111]" />
                  <span>Citations &amp; Outreach</span>
                </Link>
                <Link
                  href="/dashboard/prospecting"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-white px-3 py-2 text-xs font-semibold text-[#111111] hover:bg-[#FAF0E8] transition-colors"
                >
                  <Crosshair className="h-3.5 w-3.5 text-[#A8382B]" />
                  <span>Prospecting</span>
                </Link>
                <Link
                  href="/dashboard/leads"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-white px-3 py-2 text-xs font-semibold text-[#111111] hover:bg-[#FAF0E8] transition-colors"
                >
                  <Users className="h-3.5 w-3.5 text-[#A8382B]" />
                  <span>Leads &amp; Widget</span>
                </Link>
                <Link
                  href="/dashboard/settings"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-white px-3 py-2 text-xs font-semibold text-[#111111] hover:bg-[#FAF0E8] transition-colors"
                >
                  <Settings className="h-3.5 w-3.5 text-[#111111]" />
                  <span>White-Label &amp; Plan</span>
                </Link>
              </div>
            </div>

            {/* Quick Scan Command Bar */}
            <section className="rounded-md border border-[#111111] bg-white p-5">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#111111]">
                    New Client GEO Audit
                  </h2>
                  <p className="mt-0.5 text-xs text-[#555555]">
                    Crawls up to{" "}
                    <span className="font-mono font-semibold tabular-nums text-[#111111]">
                      {data.limits.maxPagesPerAudit}
                    </span>{" "}
                    priority pages, generates copy-paste auto-fix artifacts, and
                    creates a shareable pitch report link.
                  </p>
                </div>
              </div>
              <form
                onSubmit={handleQuickScan}
                className="mt-4 flex flex-col gap-2.5 sm:flex-row"
              >
                <div className="relative flex-1">
                  <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#555555]" />
                  <input
                    type="text"
                    value={scanUrl}
                    onChange={(e) => setScanUrl(e.target.value)}
                    placeholder="https://clientdomain.com"
                    disabled={scanning}
                    className="h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8] pl-9 pr-3 font-mono text-sm text-[#111111] placeholder:text-[#666666] focus:border-[#A8382B] focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>
                <button
                  type="submit"
                  disabled={scanning}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md bg-[#A8382B] px-5 text-sm font-semibold text-white hover:bg-[#8F2E23] disabled:cursor-not-allowed disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {scanning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Auditing Site...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span>Run Audit</span>
                    </>
                  )}
                </button>
              </form>
              {scanError && (
                <p className="mt-2.5 text-xs font-medium text-rose-700">{scanError}</p>
              )}
            </section>

            {/* Monthly Quota Bars */}
            <section>
              <h2 className="mb-3 font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                Monthly Workspace Quotas
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <QuotaBar
                  label="GEO Audits"
                  used={data.quota.auditsUsed}
                  limit={data.limits.auditsPerMonth}
                />
                <QuotaBar
                  label="AI Answer Rewrites"
                  used={data.quota.rewritesUsed}
                  limit={data.limits.rewritesPerMonth}
                />
                <QuotaBar
                  label="Live Citation Checks"
                  used={data.quota.citationChecksUsed}
                  limit={data.limits.citationChecksPerMonth}
                />
              </div>
            </section>

            {/* Audit History Table */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                  Recent Audits{" "}
                  <span className="font-mono tabular-nums text-[#111111]">
                    ({data.audits.length})
                  </span>
                </h2>
              </div>

              {data.audits.length === 0 ? (
                <div className="rounded-md border border-dashed border-[#111111] bg-white px-6 py-12 text-center">
                  <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-md border border-[#111111] bg-[#FAF0E8] text-[#111111]">
                    <Globe className="h-4 w-4" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-[#111111]">
                    No audits run in this workspace yet
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-[#555555]">
                    Enter a client domain in the command bar above to run your
                    first GEO readiness audit and generate a pitch report.
                  </p>
                </div>
              ) : (
                <div className="overflow-hidden rounded-md border border-[#111111] bg-white">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#111111] bg-[#111111] font-mono text-[11px] uppercase tracking-wider text-[#FBF1EA]">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Domain</th>
                          <th className="px-4 py-3 font-semibold">GEO Score</th>
                          <th className="px-4 py-3 font-semibold">Pages</th>
                          <th className="px-4 py-3 font-semibold">Audited</th>
                          <th className="px-4 py-3 font-semibold text-right">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#111111]/15">
                        {data.audits.map((audit) => {
                          const band = getScoreBand(audit.overallScore, 100);
                          return (
                            <tr
                              key={audit.id}
                              className="hover:bg-[#FAF0E8]/70 transition-colors"
                            >
                              <td className="px-4 py-3">
                                <Link
                                  href={`/dashboard/audits/${audit.id}`}
                                  className="font-semibold text-[#111111] hover:text-[#A8382B] transition-colors"
                                >
                                  {audit.domain}
                                </Link>
                                <div className="mt-0.5 text-xs font-mono text-[#555555] truncate max-w-[280px]">
                                  {audit.targetUrl}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-bold tabular-nums ${band.badge}`}
                                >
                                  {audit.overallScore} / 100
                                </span>
                              </td>
                              <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#111111]">
                                {audit.pagesScanned}
                              </td>
                              <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#555555]">
                                {new Date(audit.createdAt).toLocaleDateString()}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-2">
                                  <Link
                                    href={`/dashboard/audits/${audit.id}`}
                                    className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-[#FAF0E8] px-2.5 py-1 text-xs font-semibold text-[#111111] hover:bg-[#111111] hover:text-[#FBF1EA] transition-colors"
                                  >
                                    <span>Inspect</span>
                                    <ArrowUpRight className="h-3 w-3" />
                                  </Link>
                                  <Link
                                    href={`/report/${audit.publicSlug}`}
                                    target="_blank"
                                    className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-[#A8382B] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#8F2E23] transition-colors"
                                  >
                                    <span>Report</span>
                                    <ExternalLink className="h-3 w-3" />
                                  </Link>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
