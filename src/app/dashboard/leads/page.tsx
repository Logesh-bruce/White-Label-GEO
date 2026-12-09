"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import type { LeadStatus } from "@/db/schema";

interface LeadRow {
  id: string;
  orgId: string;
  prospectEmail: string;
  prospectName: string | null;
  targetUrl: string;
  auditId: string;
  overallScore: number;
  status: LeadStatus;
  createdAt: string;
  publicSlug: string | null;
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value == null ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function getScoreBadgeClass(score: number): string {
  if (score >= 75) {
    return "border-[#111111] bg-emerald-50 text-emerald-900";
  }
  if (score >= 50) {
    return "border-[#111111] bg-[#FBF1EA] text-[#A8382B]";
  }
  if (score >= 30) {
    return "border-[#111111] bg-[#F7B928] text-[#111111]";
  }
  return "border-[#111111] bg-rose-100 text-rose-900";
}

export default function LeadsAndWidgetPage() {
  const router = useRouter();
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [orgSlug, setOrgSlug] = useState<string>("");
  const [origin, setOrigin] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadLeads() {
      try {
        const res = await fetch("/api/leads", { cache: "no-store" });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          if (active) setError(json?.error || "Failed to load leads.");
          return;
        }
        if (active) {
          setOrigin(window.location.origin);
          setLeads(Array.isArray(json?.leads) ? json.leads : []);
          setOrgSlug(typeof json?.orgSlug === "string" ? json.orgSlug : "");
        }
      } catch {
        if (active) setError("Network error while loading leads.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadLeads();
    return () => {
      active = false;
    };
  }, [router]);

  const embedPath = orgSlug ? `/embed/${orgSlug}` : "";
  const iframeSnippet = orgSlug
    ? `<iframe src="${origin}/embed/${orgSlug}" width="100%" height="560" style="border:0;border-radius:12px;"></iframe>`
    : "";

  const handleCopySnippet = async () => {
    if (!iframeSnippet) return;
    try {
      await navigator.clipboard.writeText(iframeSnippet);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleStatusChange = async (leadId: string, nextStatus: LeadStatus) => {
    const previousLeads = leads;
    setUpdatingId(leadId);
    setLeads((curr) =>
      curr.map((l) => (l.id === leadId ? { ...l, status: nextStatus } : l))
    );

    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (!res.ok) {
        setLeads(previousLeads);
      }
    } catch {
      setLeads(previousLeads);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Prospect Email",
      "Prospect Name",
      "Domain",
      "Target URL",
      "GEO Score",
      "Status",
      "Pitch Report URL",
      "Captured At",
    ];
    const rows = leads.map((lead) => [
      escapeCsvCell(lead.prospectEmail),
      escapeCsvCell(lead.prospectName ?? ""),
      escapeCsvCell(extractDomain(lead.targetUrl)),
      escapeCsvCell(lead.targetUrl),
      escapeCsvCell(lead.overallScore),
      escapeCsvCell(lead.status),
      escapeCsvCell(
        lead.publicSlug ? `${origin}/report/${lead.publicSlug}` : ""
      ),
      escapeCsvCell(new Date(lead.createdAt).toISOString()),
    ]);

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `geo-leads-${orgSlug || "export"}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF1EA] text-[#111111]">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 space-y-8">
        <div className="border-b border-[#111111] pb-5">
          <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#A8382B]">
            Inbound Lead Generation
          </div>
          <h1 className="font-display mt-1 text-3xl font-bold tracking-tight text-[#111111]">
            Leads &amp; Embeddable Widget
          </h1>
          <p className="mt-1 text-sm text-[#555555]">
            Embed a white-label GEO audit widget on your agency website and
            manage inbound prospect leads.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24 text-sm text-[#555555]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#A8382B]" />
            Loading widget studio &amp; leads...
          </div>
        ) : error ? (
          <div className="rounded-md border border-[#111111] bg-rose-50 p-4 text-sm font-medium text-rose-800">
            {error}
          </div>
        ) : (
          <>
            {/* Embeddable Lead-Gen Widget Studio */}
            <section className="rounded-md border border-[#111111] bg-white p-5 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#111111]">
                    <Code2 className="h-4 w-4 text-[#A8382B]" />
                    <span>Embeddable Lead-Gen Widget Studio</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-[#555555]">
                    Paste this iframe snippet into Webflow, WordPress, Framer, or
                    any landing page to capture GEO audit leads automatically.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {embedPath && (
                    <Link
                      href={embedPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-[#FAF0E8] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#111111] hover:text-[#FBF1EA] transition-colors"
                    >
                      <span>Preview Widget</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleCopySnippet}
                    disabled={!iframeSnippet}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#A8382B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#8F2E23] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {copiedSnippet ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied Snippet</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Embed Code</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <pre className="overflow-x-auto rounded-md border border-[#111111] bg-[#111111] p-4 font-mono text-xs leading-relaxed text-[#FBF1EA]">
                  {iframeSnippet || "Organization slug unavailable."}
                </pre>
              </div>
            </section>

            {/* Captured Leads CRM Table */}
            <section className="rounded-md border border-[#111111] bg-white p-5 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#111111]">
                    <Users className="h-4 w-4 text-[#A8382B]" />
                    <span>
                      Captured Leads{" "}
                      <span className="font-mono tabular-nums text-[#555555]">
                        ({leads.length})
                      </span>
                    </span>
                  </h2>
                  <p className="mt-0.5 text-xs text-[#555555]">
                    Prospects who ran an instant GEO scan through your embedded
                    widget.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={leads.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-[#FAF0E8] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#A8382B] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 transition-colors self-start cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>

              {leads.length === 0 ? (
                <div className="mt-5 rounded-md border border-dashed border-[#111111] bg-[#FAF0E8] px-6 py-12 text-center">
                  <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-md border border-[#111111] bg-white text-[#111111]">
                    <Users className="h-4 w-4" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-[#111111]">
                    No widget leads captured yet
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-[#555555]">
                    Share or embed your widget snippet above to start capturing
                    inbound prospect audits.
                  </p>
                </div>
              ) : (
                <div className="mt-4 overflow-hidden rounded-md border border-[#111111] bg-white">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#111111] bg-[#111111] font-mono text-[11px] uppercase tracking-wider text-[#FBF1EA]">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Prospect</th>
                          <th className="px-4 py-3 font-semibold">Domain</th>
                          <th className="px-4 py-3 font-semibold">GEO Score</th>
                          <th className="px-4 py-3 font-semibold">Pitch Report</th>
                          <th className="px-4 py-3 font-semibold">Status</th>
                          <th className="px-4 py-3 font-semibold">Captured</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#111111]/15">
                        {leads.map((lead) => (
                          <tr
                            key={lead.id}
                            className="hover:bg-[#FAF0E8]/70 transition-colors"
                          >
                            <td className="px-4 py-3">
                              <div className="font-semibold text-[#111111]">
                                {lead.prospectEmail}
                              </div>
                              {lead.prospectName && (
                                <div className="mt-0.5 text-[11px] text-[#555555]">
                                  {lead.prospectName}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-[#111111]">
                              {extractDomain(lead.targetUrl)}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-bold tabular-nums ${getScoreBadgeClass(lead.overallScore)}`}
                              >
                                {lead.overallScore} / 100
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {lead.publicSlug ? (
                                <Link
                                  href={`/report/${lead.publicSlug}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-semibold text-[#A8382B] hover:text-[#8F2E23] transition-colors"
                                >
                                  <span>Open Report</span>
                                  <ExternalLink className="h-3 w-3" />
                                </Link>
                              ) : (
                                <span className="text-[#555555]">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <select
                                aria-label={`Lead status for ${lead.prospectEmail}`}
                                value={lead.status}
                                disabled={updatingId === lead.id}
                                onChange={(e) =>
                                  handleStatusChange(
                                    lead.id,
                                    e.target.value as LeadStatus
                                  )
                                }
                                className="h-8 rounded-sm border border-[#111111] bg-[#FAF0E8] px-2.5 text-xs font-semibold text-[#111111] focus:border-[#A8382B] focus:bg-white focus:outline-none disabled:opacity-60"
                              >
                                <option value="new">New</option>
                                <option value="contacted">Contacted</option>
                                <option value="closed">Closed</option>
                              </select>
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums text-[#555555] whitespace-nowrap">
                              {new Date(lead.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
