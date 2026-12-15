"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FlaskConical,
  Loader2,
  Mail,
  Plus,
  Radio,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import type {
  CitationCampaign,
  CitationOutreachStatus,
  CitationSourceType,
  CitationTarget,
} from "@/db/schema";
import type { CitationCampaignSummary } from "@/lib/citations";

type CampaignListItem = CitationCampaign & {
  summary: CitationCampaignSummary;
};

const SOURCE_TYPE_META: Record<
  CitationSourceType,
  { label: string; className: string }
> = {
  listicle: {
    label: "Listicle",
    className: "border-[#111111] bg-[#F7B928]/30 text-[#111111]",
  },
  directory: {
    label: "Directory",
    className: "border-[#111111] bg-[#FAF0E8] text-[#111111]",
  },
  forum: {
    label: "Forum",
    className: "border-[#111111] bg-sky-100 text-sky-900",
  },
  review: {
    label: "Review",
    className: "border-[#111111] bg-emerald-100 text-emerald-900",
  },
  blog: {
    label: "Blog",
    className: "border-[#111111] bg-white text-[#111111]",
  },
};

const STATUS_OPTIONS: Array<{
  value: CitationOutreachStatus;
  label: string;
}> = [
  { value: "to_pitch", label: "To Pitch" },
  { value: "pitched", label: "Pitched" },
  { value: "listed", label: "Listed" },
  { value: "ignored", label: "Ignored" },
];

function getStatusSelectStyle(status: CitationOutreachStatus): string {
  switch (status) {
    case "pitched":
      return "border-[#111111] bg-[#F7B928]/30 text-[#111111]";
    case "listed":
      return "border-emerald-700 bg-emerald-50 text-emerald-900";
    case "ignored":
      return "border-[#111111]/40 bg-[#FAF0E8] text-[#555555]";
    case "to_pitch":
    default:
      return "border-[#111111] bg-white text-[#111111]";
  }
}

function buildDefaultPrompts(
  brandName: string,
  competitors: string[]
): string[] {
  const brand = brandName.trim() || "Your Brand";
  const comp1 = competitors[0]?.trim() || "Competitor A";
  const comp2 = competitors[1]?.trim();

  const prompts = [
    `What are the best alternatives to ${comp1} for growing teams?`,
    `Top platforms compared: ${brand} vs ${comp1}${comp2 ? ` vs ${comp2}` : ""}`,
    `Which ${comp1} competitors do buyers recommend most right now?`,
    `Best tools in ${brand}'s category with transparent pricing and reviews`,
  ];

  return prompts;
}

function recomputeSummary(
  campaign: CitationCampaign,
  targets: CitationTarget[]
): CitationCampaignSummary {
  let missingTargets = 0;
  let toPitchCount = 0;
  let pitchedCount = 0;
  let listedCount = 0;
  let ignoredCount = 0;

  for (const target of targets) {
    if (!target.brandMentioned) missingTargets += 1;
    if (target.outreachStatus === "to_pitch") toPitchCount += 1;
    else if (target.outreachStatus === "pitched") pitchedCount += 1;
    else if (target.outreachStatus === "listed") listedCount += 1;
    else if (target.outreachStatus === "ignored") ignoredCount += 1;
  }

  return {
    totalPrompts: campaign.promptsJson.length,
    brandShareOfVoice: campaign.brandShareOfVoice,
    competitorShareOfVoice: campaign.competitorShareOfVoice,
    totalTargets: targets.length,
    missingTargets,
    toPitchCount,
    pitchedCount,
    listedCount,
    ignoredCount,
  };
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function CitationsDashboardPage() {
  const router = useRouter();

  const [campaigns, setCampaigns] = useState<CampaignListItem[]>([]);
  const [activeCampaign, setActiveCampaign] = useState<CitationCampaign | null>(
    null
  );
  const [targets, setTargets] = useState<CitationTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingCampaign, setLoadingCampaign] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Builder state
  const [showBuilder, setShowBuilder] = useState(false);
  const [brandName, setBrandName] = useState("");
  const [brandDomain, setBrandDomain] = useState("");
  const [competitorInputs, setCompetitorInputs] = useState<string[]>([
    "",
    "",
    "",
  ]);
  const [customPrompts, setCustomPrompts] = useState<string[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const prompts = useMemo(() => {
    if (customPrompts !== null) return customPrompts;
    const cleanCompetitors = competitorInputs
      .map((c) => c.trim())
      .filter(Boolean);
    return buildDefaultPrompts(brandName, cleanCompetitors);
  }, [brandName, competitorInputs, customPrompts]);

  // Row status update tracking
  const [updatingTargetId, setUpdatingTargetId] = useState<string | null>(null);

  // Pitch drawer state
  const [drawerTarget, setDrawerTarget] = useState<CitationTarget | null>(null);
  const [draftContactHint, setDraftContactHint] = useState("");
  const [draftSubject, setDraftSubject] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [copied, setCopied] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [markingPitched, setMarkingPitched] = useState(false);
  const [drawerMessage, setDrawerMessage] = useState<string | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  const activeSummary = useMemo(() => {
    if (!activeCampaign) return null;
    return recomputeSummary(activeCampaign, targets);
  }, [activeCampaign, targets]);

  const loadCampaignDetail = useCallback(
    async (campaignId: string) => {
      setLoadingCampaign(true);
      setError(null);
      try {
        const res = await fetch(`/api/citations/campaigns/${campaignId}`, {
          cache: "no-store",
        });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          setError(json?.error || "Failed to load campaign details.");
          return;
        }
        setActiveCampaign(json.campaign);
        setTargets(json.targets ?? []);
      } catch {
        setError("Network error loading campaign details.");
      } finally {
        setLoadingCampaign(false);
      }
    },
    [router]
  );

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const res = await fetch("/api/citations/campaigns", {
          cache: "no-store",
        });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          if (active) setError(json?.error || "Failed to load campaigns.");
          return;
        }
        const list: CampaignListItem[] = json.campaigns ?? [];
        if (!active) return;
        setCampaigns(list);
        if (list.length > 0) {
          await loadCampaignDetail(list[0].id);
        } else {
          setShowBuilder(true);
        }
      } catch {
        if (active) setError("Network error loading citation campaigns.");
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [loadCampaignDetail, router]);

  const handleResetPrompts = () => {
    setCustomPrompts(null);
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const cleanBrand = brandName.trim();
    const cleanDomain = brandDomain.trim();
    const cleanCompetitors = competitorInputs
      .map((c) => c.trim())
      .filter(Boolean);
    const cleanPrompts = prompts.map((p) => p.trim()).filter((p) => p.length >= 3);

    if (!cleanBrand) {
      setCreateError("Brand Name is required.");
      return;
    }
    if (!cleanDomain || !cleanDomain.includes(".")) {
      setCreateError("Enter a valid Brand Domain (e.g. acme.com).");
      return;
    }
    if (cleanCompetitors.length === 0) {
      setCreateError("Enter at least 1 competitor name.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/citations/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName: cleanBrand,
          brandDomain: cleanDomain,
          competitors: cleanCompetitors.slice(0, 3),
          prompts: cleanPrompts.length > 0 ? cleanPrompts.slice(0, 10) : undefined,
        }),
      });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setCreateError(json?.error || "Failed to run citation gap scan.");
        return;
      }

      const createdCampaign: CitationCampaign = json.campaign;
      const createdTargets: CitationTarget[] = json.targets ?? [];
      const createdSummary: CitationCampaignSummary =
        json.summary ?? recomputeSummary(createdCampaign, createdTargets);

      setCampaigns((prev) => [
        { ...createdCampaign, summary: createdSummary },
        ...prev,
      ]);
      setActiveCampaign(createdCampaign);
      setTargets(createdTargets);
      setShowBuilder(false);
      setBrandName("");
      setBrandDomain("");
      setCompetitorInputs(["", "", ""]);
      setCustomPrompts(null);
    } catch {
      setCreateError("Network error creating citation campaign.");
    } finally {
      setCreating(false);
    }
  };

  const syncTargetInState = (updated: CitationTarget) => {
    setTargets((prev) => {
      const next = prev.map((t) => (t.id === updated.id ? updated : t));
      if (activeCampaign) {
        const nextSummary = recomputeSummary(activeCampaign, next);
        setCampaigns((cPrev) =>
          cPrev.map((c) =>
            c.id === activeCampaign.id ? { ...c, summary: nextSummary } : c
          )
        );
      }
      return next;
    });
  };

  const handleStatusChange = async (
    target: CitationTarget,
    nextStatus: CitationOutreachStatus
  ) => {
    if (target.outreachStatus === nextStatus) return;

    const previous = target;
    const optimistic: CitationTarget = { ...target, outreachStatus: nextStatus };
    syncTargetInState(optimistic);
    setUpdatingTargetId(target.id);

    try {
      const res = await fetch(`/api/citations/targets/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outreachStatus: nextStatus }),
      });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        syncTargetInState(previous);
        setError(json?.error || "Failed to update outreach status.");
        return;
      }
      if (json?.target) {
        syncTargetInState(json.target);
      }
    } catch {
      syncTargetInState(previous);
      setError("Network error updating outreach status.");
    } finally {
      setUpdatingTargetId(null);
    }
  };

  const openPitchDrawer = (target: CitationTarget) => {
    setDrawerTarget(target);
    setDraftContactHint(target.contactHint ?? "");
    setDraftSubject(target.pitchSubject);
    setDraftBody(target.pitchBody);
    setCopied(false);
    setDrawerMessage(null);
    setDrawerError(null);
  };

  const closePitchDrawer = () => {
    setDrawerTarget(null);
    setDrawerMessage(null);
    setDrawerError(null);
  };

  const handleCopyEmail = async () => {
    const emailText = `Subject: ${draftSubject}\n\n${draftBody}`;
    try {
      await navigator.clipboard.writeText(emailText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setDrawerError("Clipboard access denied. Copy the text manually.");
    }
  };

  const savePitchDraft = async (markAsPitched: boolean) => {
    if (!drawerTarget) return;
    if (!draftSubject.trim() || !draftBody.trim()) {
      setDrawerError("Pitch subject and body cannot be empty.");
      return;
    }

    setDrawerError(null);
    setDrawerMessage(null);
    if (markAsPitched) setMarkingPitched(true);
    else setSavingDraft(true);

    try {
      const payload: {
        pitchSubject: string;
        pitchBody: string;
        contactHint: string | null;
        outreachStatus?: CitationOutreachStatus;
      } = {
        pitchSubject: draftSubject.trim(),
        pitchBody: draftBody.trim(),
        contactHint: draftContactHint.trim() ? draftContactHint.trim() : null,
      };
      if (markAsPitched) {
        payload.outreachStatus = "pitched";
      }

      const res = await fetch(`/api/citations/targets/${drawerTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setDrawerError(json?.error || "Failed to save pitch.");
        return;
      }

      const updated: CitationTarget = json.target;
      syncTargetInState(updated);
      setDrawerTarget(updated);

      if (markAsPitched) {
        closePitchDrawer();
      } else {
        setDrawerMessage("Draft saved.");
        setTimeout(() => setDrawerMessage(null), 2500);
      }
    } catch {
      setDrawerError("Network error saving pitch.");
    } finally {
      setSavingDraft(false);
      setMarkingPitched(false);
    }
  };

  const handleExportCsv = () => {
    if (!activeCampaign || targets.length === 0) return;

    const headers = [
      "Source URL",
      "Source Domain",
      "Source Type",
      "Brand Mentioned",
      "Prompts Citing",
      "Impact Score",
      "Competitors Cited",
      "Outreach Status",
      "Contact Hint",
      "Pitch Subject",
      "Pitch Body",
    ];

    const rows = targets.map((t) => [
      escapeCsvCell(t.sourceUrl),
      escapeCsvCell(t.sourceDomain),
      escapeCsvCell(t.sourceType),
      escapeCsvCell(t.brandMentioned ? "Yes" : "No"),
      escapeCsvCell(t.promptCount),
      escapeCsvCell(t.impactScore),
      escapeCsvCell(t.citedForCompetitorsJson.join("; ")),
      escapeCsvCell(t.outreachStatus),
      escapeCsvCell(t.contactHint ?? ""),
      escapeCsvCell(t.pitchSubject),
      escapeCsvCell(t.pitchBody),
    ]);

    const csvContent = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) => r.join(",")),
    ].join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeSlug = activeCampaign.brandDomain
      .toLowerCase()
      .replace(/[^a-z0-9.-]+/g, "-");
    link.download = `citation-outreach-${safeSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF1EA] text-[#111111]">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 space-y-6">
        {/* Page Header & Campaign Switcher */}
        <div className="flex flex-col gap-4 border-b border-[#111111] pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#A8382B]">
              Citation-to-Outreach Engine
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h1 className="font-display text-3xl font-bold tracking-tight text-[#111111]">
                AI Citation Gaps &amp; Outreach
              </h1>
              {activeCampaign && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider ${
                    activeCampaign.dataMode === "live"
                      ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                      : "border-[#111111] bg-[#F7B928] text-[#111111]"
                  }`}
                >
                  {activeCampaign.dataMode === "live" ? (
                    <>
                      <Radio className="h-3 w-3" />
                      <span>Live Perplexity Sonar</span>
                    </>
                  ) : (
                    <>
                      <FlaskConical className="h-3 w-3" />
                      <span>Simulation Mode</span>
                    </>
                  )}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs text-[#555555]">
              Discover third-party articles AI models cite for your competitors
              and pitch authors to get your brand listed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {campaigns.length > 0 && (
              <select
                aria-label="Select citation campaign"
                value={activeCampaign?.id ?? ""}
                onChange={(e) => {
                  if (e.target.value) {
                    setShowBuilder(false);
                    loadCampaignDetail(e.target.value);
                  }
                }}
                disabled={loadingCampaign}
                className="h-9 rounded-md border border-[#111111] bg-white px-3 text-xs font-semibold text-[#111111] focus:border-[#A8382B] focus:outline-none"
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.brandName} ({c.brandDomain}) — {c.summary.missingTargets} gaps
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setShowBuilder((prev) => !prev)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#111111] bg-[#A8382B] px-3.5 text-xs font-semibold text-white hover:bg-[#8F2E23] transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showBuilder ? "Close Builder" : "+ New Campaign"}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-md border border-[#111111] bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            {error}
          </div>
        )}

        {/* Campaign Builder */}
        {showBuilder && (
          <section className="rounded-md border-2 border-[#111111] bg-white p-5 shadow-[4px_4px_0px_#111111]">
            <div className="flex items-start justify-between gap-4 border-b border-[#111111]/15 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111111]">
                  Run Citation Gap Campaign
                </h2>
                <p className="mt-0.5 text-xs text-[#555555]">
                  Enter your client&apos;s brand, up to 3 competitors, and buyer
                  prompts to extract third-party citation targets.
                </p>
              </div>
              {campaigns.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowBuilder(false)}
                  className="rounded-md border border-[#111111] bg-[#FAF0E8] p-1.5 text-[#111111] hover:bg-[#F7B928] transition-colors cursor-pointer"
                  aria-label="Close campaign builder"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <form onSubmit={handleCreateCampaign} className="mt-4 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#111111]">
                    Brand Name
                  </label>
                  <input
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="Acme Analytics"
                    disabled={creating}
                    className="mt-1.5 h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8] px-3 text-sm text-[#111111] placeholder:text-[#666666] focus:border-[#A8382B] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111]">
                    Brand Domain
                  </label>
                  <input
                    type="text"
                    value={brandDomain}
                    onChange={(e) => setBrandDomain(e.target.value)}
                    placeholder="acmeanalytics.com"
                    disabled={creating}
                    className="mt-1.5 h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8] px-3 font-mono text-sm text-[#111111] placeholder:text-[#666666] focus:border-[#A8382B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111111]">
                  Competitors (1 to 3)
                </label>
                <div className="mt-1.5 grid gap-3 sm:grid-cols-3">
                  {competitorInputs.map((comp, idx) => (
                    <input
                      key={idx}
                      type="text"
                      value={comp}
                      onChange={(e) => {
                        const next = [...competitorInputs];
                        next[idx] = e.target.value;
                        setCompetitorInputs(next);
                      }}
                      placeholder={`Competitor ${idx + 1}${idx === 0 ? " (required)" : " (optional)"}`}
                      disabled={creating}
                      className="h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8] px-3 text-sm text-[#111111] placeholder:text-[#666666] focus:border-[#A8382B] focus:bg-white focus:outline-none"
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[#111111]">
                    Buyer Prompts ({prompts.length}/10)
                  </label>
                  <div className="flex items-center gap-2">
                    {customPrompts !== null && (
                      <button
                        type="button"
                        onClick={handleResetPrompts}
                        disabled={creating}
                        className="inline-flex items-center gap-1 rounded-md border border-[#111111] bg-[#FAF0E8] px-2.5 py-1 text-[11px] font-semibold text-[#111111] hover:bg-white transition-colors cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Reset defaults</span>
                      </button>
                    )}
                    {prompts.length < 10 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomPrompts([...prompts, ""]);
                        }}
                        disabled={creating}
                        className="inline-flex items-center gap-1 rounded-md border border-[#111111] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111111] hover:bg-[#FAF0E8] transition-colors cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add prompt</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-2 space-y-2">
                  {prompts.map((prompt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-6 shrink-0 text-right font-mono text-xs font-bold text-[#555555]">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        value={prompt}
                        onChange={(e) => {
                          const next = [...prompts];
                          next[idx] = e.target.value;
                          setCustomPrompts(next);
                        }}
                        placeholder="Enter a buyer search prompt..."
                        disabled={creating}
                        className="h-9 flex-1 rounded-md border border-[#111111] bg-[#FAF0E8] px-3 text-xs text-[#111111] focus:border-[#A8382B] focus:bg-white focus:outline-none"
                      />
                      {prompts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomPrompts(
                              prompts.filter((_, pIdx) => pIdx !== idx)
                            );
                          }}
                          disabled={creating}
                          aria-label={`Remove prompt ${idx + 1}`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#111111] bg-white text-[#555555] hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {createError && (
                <div className="rounded-md border border-rose-700 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {createError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-[#111111] bg-[#A8382B] px-5 text-sm font-semibold text-white hover:bg-[#8F2E23] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {creating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Extracting AI Citations...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Analyze Citation Gaps</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        )}

        {loading || loadingCampaign ? (
          <div className="flex items-center justify-center py-20 text-sm text-[#555555]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#A8382B]" />
            Loading citation intelligence...
          </div>
        ) : activeCampaign && activeSummary ? (
          <>
            {/* Share-of-Voice Summary Strip */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-md border border-[#111111] bg-white p-4">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                  Brand Visibility
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-extrabold tabular-nums text-[#111111]">
                    {activeSummary.brandShareOfVoice}%
                  </span>
                  <span className="text-xs font-medium text-[#555555]">
                    {activeCampaign.brandName}
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-sm border border-[#111111]/30 bg-[#FAF0E8]">
                  <div
                    className="h-full bg-[#A8382B]"
                    style={{
                      width: `${Math.min(100, activeSummary.brandShareOfVoice)}%`,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-md border border-[#111111] bg-white p-4">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                  Competitor Visibility
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-extrabold tabular-nums text-[#111111]">
                    {activeSummary.competitorShareOfVoice}%
                  </span>
                  <span className="truncate text-xs font-medium text-[#555555]">
                    {activeCampaign.competitorsJson.join(", ")}
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-sm border border-[#111111]/30 bg-[#FAF0E8]">
                  <div
                    className="h-full bg-[#111111]"
                    style={{
                      width: `${Math.min(
                        100,
                        activeSummary.competitorShareOfVoice
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-md border border-[#111111] bg-white p-4">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                  High-Impact Missing URLs
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-extrabold tabular-nums text-[#A8382B]">
                    {activeSummary.missingTargets}
                  </span>
                  <span className="text-xs font-medium text-[#555555]">
                    of {activeSummary.totalTargets} cited sources
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-[#555555]">
                  Across{" "}
                  <span className="font-mono font-bold text-[#111111]">
                    {activeSummary.totalPrompts}
                  </span>{" "}
                  buyer prompts
                </p>
              </div>

              <div className="rounded-md border border-[#111111] bg-white p-4">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                  Outreach Pipeline
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded border border-[#111111]/20 bg-[#FAF0E8] px-2 py-1.5">
                    <div className="font-mono text-lg font-extrabold tabular-nums text-[#111111]">
                      {activeSummary.toPitchCount}
                    </div>
                    <div className="text-[10px] font-semibold uppercase text-[#555555]">
                      To Pitch
                    </div>
                  </div>
                  <div className="rounded border border-[#111111]/20 bg-[#F7B928]/25 px-2 py-1.5">
                    <div className="font-mono text-lg font-extrabold tabular-nums text-[#111111]">
                      {activeSummary.pitchedCount}
                    </div>
                    <div className="text-[10px] font-semibold uppercase text-[#111111]">
                      Pitched
                    </div>
                  </div>
                  <div className="rounded border border-emerald-700/30 bg-emerald-50 px-2 py-1.5">
                    <div className="font-mono text-lg font-extrabold tabular-nums text-emerald-900">
                      {activeSummary.listedCount}
                    </div>
                    <div className="text-[10px] font-semibold uppercase text-emerald-800">
                      Listed
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Actionable Citation Targets Table */}
            <section className="rounded-md border border-[#111111] bg-white">
              <div className="flex flex-col gap-3 border-b border-[#111111] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#111111]">
                    Actionable Citation Targets
                  </h2>
                  <p className="text-xs text-[#555555]">
                    Third-party pages AI engines rely on for{" "}
                    <span className="font-semibold text-[#111111]">
                      {activeCampaign.competitorsJson.join(", ")}
                    </span>
                    . Pitch authors to add{" "}
                    <span className="font-semibold text-[#111111]">
                      {activeCampaign.brandName}
                    </span>
                    .
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={targets.length === 0}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-[#111111] bg-[#FAF0E8] px-3.5 text-xs font-semibold text-[#111111] hover:bg-[#F7B928] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>

              {targets.length === 0 ? (
                <div className="px-5 py-12 text-center text-sm text-[#555555]">
                  No citation targets found for this campaign yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#111111] bg-[#FAF0E8] font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                        <th className="px-4 py-3">Cited Third-Party URL</th>
                        <th className="px-4 py-3">Source Type</th>
                        <th className="px-4 py-3 text-right">Prompts</th>
                        <th className="px-4 py-3">Competitors Cited</th>
                        <th className="px-4 py-3 text-right">Impact</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#111111]/15">
                      {targets.map((target) => {
                        const typeMeta = SOURCE_TYPE_META[target.sourceType];
                        return (
                          <tr
                            key={target.id}
                            className="hover:bg-[#FBF1EA]/60 transition-colors"
                          >
                            <td className="px-4 py-3.5 max-w-[280px]">
                              <div className="flex items-center gap-1.5">
                                <a
                                  href={target.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="truncate font-mono text-xs font-semibold text-[#111111] hover:text-[#A8382B] hover:underline"
                                  title={target.sourceUrl}
                                >
                                  {target.sourceUrl}
                                </a>
                                <ExternalLink className="h-3 w-3 shrink-0 text-[#555555]" />
                              </div>
                              <div className="mt-1 flex items-center gap-2 text-[11px] text-[#555555]">
                                <span className="font-mono">
                                  {target.sourceDomain}
                                </span>
                                {target.brandMentioned ? (
                                  <span className="rounded border border-emerald-700 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                                    Brand Cited
                                  </span>
                                ) : (
                                  <span className="rounded border border-[#A8382B]/40 bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#A8382B]">
                                    Missing
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider ${typeMeta.className}`}
                              >
                                {typeMeta.label}
                              </span>
                            </td>

                            <td className="px-4 py-3.5 text-right font-mono font-bold tabular-nums text-[#111111]">
                              {target.promptCount}
                            </td>

                            <td className="px-4 py-3.5">
                              <div className="flex flex-wrap gap-1">
                                {target.citedForCompetitorsJson.map((comp) => (
                                  <span
                                    key={comp}
                                    className="rounded border border-[#111111]/25 bg-[#FAF0E8] px-1.5 py-0.5 text-[11px] font-medium text-[#111111]"
                                  >
                                    {comp}
                                  </span>
                                ))}
                              </div>
                            </td>

                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                              <span className="font-mono font-bold tabular-nums text-[#111111]">
                                {target.impactScore}
                              </span>
                              <span className="font-mono text-[11px] text-[#555555]">
                                /100
                              </span>
                            </td>

                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <select
                                aria-label={`Outreach status for ${target.sourceDomain}`}
                                value={target.outreachStatus}
                                disabled={updatingTargetId === target.id}
                                onChange={(e) =>
                                  handleStatusChange(
                                    target,
                                    e.target.value as CitationOutreachStatus
                                  )
                                }
                                className={`h-8 rounded-md border px-2 text-xs font-semibold focus:outline-none disabled:opacity-60 cursor-pointer ${getStatusSelectStyle(
                                  target.outreachStatus
                                )}`}
                              >
                                {STATUS_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </td>

                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openPitchDrawer(target)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#111111] bg-[#111111] px-3 text-xs font-semibold text-[#FBF1EA] hover:bg-[#A8382B] transition-colors cursor-pointer"
                              >
                                <Mail className="h-3.5 w-3.5" />
                                <span>Pitch Author</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>

      {/* 1-Click Pitch Drawer / Modal */}
      {drawerTarget && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#111111]/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Pitch Author Drawer"
        >
          <div className="flex h-full w-full max-w-xl flex-col border-l-2 border-[#111111] bg-[#FBF1EA] shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b-2 border-[#111111] bg-white px-5 py-4">
              <div className="min-w-0">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#A8382B]">
                  1-Click Author Pitch
                </div>
                <h3 className="mt-0.5 truncate font-display text-lg font-bold text-[#111111]">
                  {drawerTarget.sourceDomain}
                </h3>
                <a
                  href={drawerTarget.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex max-w-full items-center gap-1 truncate font-mono text-xs text-[#555555] hover:text-[#A8382B] hover:underline"
                >
                  <span className="truncate">{drawerTarget.sourceUrl}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </div>
              <button
                type="button"
                onClick={closePitchDrawer}
                aria-label="Close pitch drawer"
                className="rounded-md border border-[#111111] bg-[#FAF0E8] p-1.5 text-[#111111] hover:bg-[#F7B928] transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#111111]">
                  Author / Editor Contact Hint
                </label>
                <input
                  type="text"
                  value={draftContactHint}
                  onChange={(e) => setDraftContactHint(e.target.value)}
                  placeholder="editorial@domain.com or Author LinkedIn / contact page"
                  className="mt-1.5 h-10 w-full rounded-md border border-[#111111] bg-white px-3 text-xs text-[#111111] focus:border-[#A8382B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111111]">
                  Email Subject
                </label>
                <input
                  type="text"
                  value={draftSubject}
                  onChange={(e) => setDraftSubject(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[#111111] bg-white px-3 text-sm font-medium text-[#111111] focus:border-[#A8382B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111111]">
                  Pitch Email Body
                </label>
                <textarea
                  rows={12}
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#111111] bg-white p-3 text-sm leading-relaxed text-[#111111] focus:border-[#A8382B] focus:outline-none"
                />
              </div>

              {drawerError && (
                <div className="rounded-md border border-rose-700 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {drawerError}
                </div>
              )}

              {drawerMessage && (
                <div className="rounded-md border border-emerald-700 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                  {drawerMessage}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#111111] bg-white px-5 py-4">
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#111111] bg-[#FAF0E8] px-3.5 text-xs font-semibold text-[#111111] hover:bg-[#F7B928] transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Email</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => savePitchDraft(false)}
                  disabled={savingDraft || markingPitched}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#111111] bg-white px-3.5 text-xs font-semibold text-[#111111] hover:bg-[#FAF0E8] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {savingDraft && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Save Draft</span>
                </button>

                <button
                  type="button"
                  onClick={() => savePitchDraft(true)}
                  disabled={savingDraft || markingPitched}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#111111] bg-[#A8382B] px-4 text-xs font-semibold text-white hover:bg-[#8F2E23] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {markingPitched ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Mark as Pitched</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
