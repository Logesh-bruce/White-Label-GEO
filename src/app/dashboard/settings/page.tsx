"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Loader2,
  Lock,
  Palette,
  Save,
  ShieldCheck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import type { Organization, PlanTier } from "@/db/schema";
import type { PlanLimits } from "@/lib/quotas";

interface BrandingResponse {
  branding: {
    brandName: string | null;
    brandLogoUrl: string | null;
    brandColor: string | null;
    brandCtaText: string | null;
    brandCtaUrl: string | null;
    customDomain: string | null;
  };
  planTier: PlanTier;
  whiteLabelEnabled: boolean;
}

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [planTier, setPlanTier] = useState<PlanTier>("FREE_TEASER");
  const [whiteLabelEnabled, setWhiteLabelEnabled] = useState(false);
  const [org, setOrg] = useState<Organization | null>(null);
  const [limits, setLimits] = useState<PlanLimits | null>(null);

  // Form fields
  const [brandName, setBrandName] = useState("");
  const [brandLogoUrl, setBrandLogoUrl] = useState("");
  const [brandColor, setBrandColor] = useState("#4f46e5");
  const [brandCtaText, setBrandCtaText] = useState("");
  const [brandCtaUrl, setBrandCtaUrl] = useState("");

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [brandingRes, auditsRes] = await Promise.all([
          fetch("/api/org/branding", { cache: "no-store" }),
          fetch("/api/audits", { cache: "no-store" }),
        ]);

        if (brandingRes.status === 401 || auditsRes.status === 401) {
          router.replace("/login");
          return;
        }

        const brandingJson = (await brandingRes.json()) as BrandingResponse & {
          error?: string;
        };
        const auditsJson = await auditsRes.json();

        if (!brandingRes.ok) {
          if (active)
            setError(brandingJson?.error || "Failed to load branding settings.");
          return;
        }

        if (active) {
          setPlanTier(brandingJson.planTier);
          setWhiteLabelEnabled(brandingJson.whiteLabelEnabled);
          setBrandName(brandingJson.branding.brandName ?? "");
          setBrandLogoUrl(brandingJson.branding.brandLogoUrl ?? "");
          setBrandColor(brandingJson.branding.brandColor ?? "#4f46e5");
          setBrandCtaText(brandingJson.branding.brandCtaText ?? "");
          setBrandCtaUrl(brandingJson.branding.brandCtaUrl ?? "");

          if (auditsRes.ok && auditsJson?.org) {
            setOrg(auditsJson.org);
            setLimits(auditsJson.limits);
          }
        }
      } catch {
        if (active) setError("Network error loading settings.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [router]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    setSaveMessage(null);

    try {
      const res = await fetch("/api/org/branding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName: brandName.trim() || null,
          brandLogoUrl: brandLogoUrl.trim() || null,
          brandColor: brandColor.trim() || null,
          brandCtaText: brandCtaText.trim() || null,
          brandCtaUrl: brandCtaUrl.trim() || null,
        }),
      });
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setSaveError(json?.error || "Failed to save branding settings.");
        return;
      }
      setSaveMessage("White-label branding saved.");
      setTimeout(() => setSaveMessage(null), 3000);
    } catch {
      setSaveError("Network error while saving branding.");
    } finally {
      setSaving(false);
    }
  };

  const previewColor = /^#[0-9a-fA-F]{6}$/.test(brandColor)
    ? brandColor
    : "#4f46e5";

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF1EA] text-[#111111]">
      <Navbar />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 space-y-8">
        <div className="border-b border-[#111111] pb-5">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#555555] hover:text-[#A8382B] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Workspace</span>
          </Link>
          <h1 className="font-display mt-3 text-3xl font-bold tracking-tight text-[#111111]">
            White-Label Branding &amp; Plan Settings
          </h1>
          <p className="mt-1 text-xs text-[#555555]">
            Configure your agency identity for public pitch reports and review
            your workspace limits.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-sm text-[#555555]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#A8382B]" />
            Loading settings...
          </div>
        ) : error ? (
          <div className="rounded-md border border-[#111111] bg-rose-50 p-4 text-sm font-medium text-rose-800">
            {error}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            {/* White-Label Branding Studio */}
            <section className="lg:col-span-2 rounded-md border border-[#111111] bg-white p-6 space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-[#111111] pb-4">
                <div>
                  <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#111111]">
                    <Palette className="h-4 w-4 text-[#A8382B]" />
                    <span>White-Label Branding Studio</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-[#555555]">
                    Removes all GEO Audit Studio branding from{" "}
                    <code className="rounded-sm bg-[#FAF0E8] px-1 py-0.5 font-mono text-[#111111]">
                      /report/[slug]
                    </code>{" "}
                    and renders your agency identity.
                  </p>
                </div>
                {!whiteLabelEnabled && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-[#111111] bg-[#F7B928] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#111111]">
                    <Lock className="h-3 w-3" />
                    AGENCY Plan
                  </span>
                )}
              </div>

              {!whiteLabelEnabled && (
                <div className="rounded-md border border-[#111111] bg-[#F7B928]/20 p-4 text-xs text-[#111111]">
                  <p className="font-bold">
                    White-label branding is locked on {planTier.replace("_", " ")}
                  </p>
                  <p className="mt-1 text-[#444444]">
                    Upgrade to <span className="font-bold">AGENCY</span> or{" "}
                    <span className="font-bold">AGENCY PRO</span> to unlock
                    custom agency headers, logos, brand colors, and client CTA
                    buttons on public pitch reports.
                  </p>
                </div>
              )}

              {/* Live White-Label Header Preview */}
              <div>
                <div className="mb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                  Live Pitch Report Header Preview
                </div>
                <div
                  className="rounded-md border border-[#111111] bg-[#FBF1EA] p-4 text-[#111111]"
                  style={{ borderTop: `4px solid ${previewColor}` }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {brandLogoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={brandLogoUrl}
                          alt={brandName || "Agency Logo"}
                          className="h-8 w-auto max-w-[140px] object-contain"
                        />
                      ) : (
                        <span
                          className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-[#111111] text-xs font-bold text-white"
                          style={{ backgroundColor: previewColor }}
                        >
                          {(brandName || org?.name || "A").slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div>
                        <div className="text-sm font-bold text-[#111111]">
                          {brandName || org?.name || "Your Agency Name"}
                        </div>
                        <div className="text-[11px] font-medium text-[#555555]">
                          AI Search Readiness Pitch Report
                        </div>
                      </div>
                    </div>
                    {brandCtaText && (
                      <span
                        className="inline-flex items-center rounded-sm border border-[#111111] px-3 py-1.5 text-xs font-semibold text-white"
                        style={{ backgroundColor: previewColor }}
                      >
                        {brandCtaText}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                    Agency Brand Name
                  </label>
                  <input
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    disabled={!whiteLabelEnabled || saving}
                    placeholder="Apex Digital Partners"
                    className="mt-1.5 h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8] px-3 text-sm text-[#111111] placeholder:text-[#666666] focus:border-[#A8382B] focus:bg-white focus:outline-none disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                    Brand Logo URL (http/https)
                  </label>
                  <input
                    type="url"
                    value={brandLogoUrl}
                    onChange={(e) => setBrandLogoUrl(e.target.value)}
                    disabled={!whiteLabelEnabled || saving}
                    placeholder="https://agency.com/logo.png"
                    className="mt-1.5 h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8] px-3 font-mono text-sm text-[#111111] placeholder:text-[#666666] focus:border-[#A8382B] focus:bg-white focus:outline-none disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                    Brand Accent Color (Hex)
                  </label>
                  <div className="mt-1.5 flex items-center gap-3">
                    <input
                      type="color"
                      value={previewColor}
                      onChange={(e) => setBrandColor(e.target.value)}
                      disabled={!whiteLabelEnabled || saving}
                      className="h-10 w-12 cursor-pointer rounded-md border border-[#111111] bg-[#FAF0E8] p-1 disabled:opacity-50"
                    />
                    <input
                      type="text"
                      value={brandColor}
                      onChange={(e) => setBrandColor(e.target.value)}
                      disabled={!whiteLabelEnabled || saving}
                      placeholder="#4f46e5"
                      className="h-10 flex-1 rounded-md border border-[#111111] bg-[#FAF0E8] px-3 font-mono text-sm text-[#111111] placeholder:text-[#666666] focus:border-[#A8382B] focus:bg-white focus:outline-none disabled:opacity-50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                      Report CTA Button Text
                    </label>
                    <input
                      type="text"
                      value={brandCtaText}
                      onChange={(e) => setBrandCtaText(e.target.value)}
                      disabled={!whiteLabelEnabled || saving}
                      placeholder="Book Strategy Call"
                      className="mt-1.5 h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8] px-3 text-sm text-[#111111] placeholder:text-[#666666] focus:border-[#A8382B] focus:bg-white focus:outline-none disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                      Report CTA URL
                    </label>
                    <input
                      type="url"
                      value={brandCtaUrl}
                      onChange={(e) => setBrandCtaUrl(e.target.value)}
                      disabled={!whiteLabelEnabled || saving}
                      placeholder="https://cal.com/agency/geo"
                      className="mt-1.5 h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8] px-3 font-mono text-sm text-[#111111] placeholder:text-[#666666] focus:border-[#A8382B] focus:bg-white focus:outline-none disabled:opacity-50"
                    />
                  </div>
                </div>

                {saveError && (
                  <div className="rounded-md border border-[#111111] bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                    {saveError}
                  </div>
                )}

                {saveMessage && (
                  <div className="flex items-center gap-2 rounded-md border border-[#111111] bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                    <Check className="h-3.5 w-3.5" />
                    <span>{saveMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!whiteLabelEnabled || saving}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-[#A8382B] px-5 text-sm font-semibold text-white hover:bg-[#8F2E23] disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      <span>Save Branding</span>
                    </>
                  )}
                </button>
              </form>
            </section>

            {/* Plan & Billing Tier Panel */}
            <aside className="rounded-md border border-[#111111] bg-white p-6 space-y-5 self-start">
              <div className="border-b border-[#111111] pb-4">
                <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#111111]">
                  <ShieldCheck className="h-4 w-4 text-[#A8382B]" />
                  <span>Plan &amp; Billing Tier</span>
                </h2>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#555555]">Current Tier</span>
                  <span className="rounded-sm border border-[#111111] bg-[#F7B928] px-2.5 py-0.5 font-mono text-xs font-bold text-[#111111]">
                    {planTier.replace("_", " ")}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#555555]">
                    Subscription Status
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#111111]">
                    {org?.subscriptionStatus || "free_tier"}
                  </span>
                </div>
              </div>

              {limits && (
                <div className="space-y-2.5 text-xs">
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                    Monthly Plan Limits
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#111111]/15">
                    <span className="text-[#555555]">Audits / month</span>
                    <span className="font-mono font-bold tabular-nums text-[#111111]">
                      {limits.auditsPerMonth}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#111111]/15">
                    <span className="text-[#555555]">AI Rewrites / month</span>
                    <span className="font-mono font-bold tabular-nums text-[#111111]">
                      {limits.rewritesPerMonth}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#111111]/15">
                    <span className="text-[#555555]">
                      Citation Checks / month
                    </span>
                    <span className="font-mono font-bold tabular-nums text-[#111111]">
                      {limits.citationChecksPerMonth}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#111111]/15">
                    <span className="text-[#555555]">Max Pages / Audit</span>
                    <span className="font-mono font-bold tabular-nums text-[#111111]">
                      {limits.maxPagesPerAudit}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#111111]/15">
                    <span className="text-[#555555]">White-Label Reports</span>
                    <span
                      className={
                        limits.whiteLabelEnabled
                          ? "font-bold text-emerald-800"
                          : "font-medium text-[#555555]"
                      }
                    >
                      {limits.whiteLabelEnabled ? "Enabled" : "Locked"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-[#555555]">Live Citations</span>
                    <span
                      className={
                        limits.citationsEnabled
                          ? "font-bold text-emerald-800"
                          : "font-medium text-[#555555]"
                      }
                    >
                      {limits.citationsEnabled ? "Enabled" : "Locked"}
                    </span>
                  </div>
                </div>
              )}
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
