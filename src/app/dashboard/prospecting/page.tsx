"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Mail,
  Pause,
  Play,
  RotateCcw,
  Upload,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { getScoreBand } from "@/components/ScoreGauge";
import type { Organization } from "@/db/schema";
import type { PlanLimits, UsageQuotaSnapshot } from "@/lib/quotas";

const MAX_DOMAINS = 25;

const DEFAULT_SUBJECT_TEMPLATE =
  "Quick AI search audit for {{domain}} ({{score}}/100)";

const DEFAULT_BODY_TEMPLATE = `Hi there,

I ran a quick AI search readiness audit on {{domain}} to see how ChatGPT, Claude, and Perplexity read your site.

It scored {{score}}/100, and the biggest quick win I spotted is: {{top_gap}}.

I put together a clean, shareable breakdown with the exact technical details here:
{{report_url}}

No pitch — just thought it might be useful. Happy to walk through the 2-minute fix if you'd like.

Best,`;

type QueueStatus = "pending" | "scanning" | "done" | "error";

interface ProspectRow {
  id: string;
  domain: string;
  status: QueueStatus;
  score: number | null;
  topGap: string | null;
  reportUrl: string | null;
  slug: string | null;
  error: string | null;
}

interface WorkspaceMeta {
  org: Organization;
  quota: UsageQuotaSnapshot;
  limits: PlanLimits;
}

/**
 * RFC-4180 CSV line parser that respects double-quoted values and escaped quotes.
 */
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        currentRow.push(currentField);
        currentField = "";
      } else if (ch === "\n") {
        currentRow.push(currentField);
        if (currentRow.some((cell) => cell.trim().length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = "";
      } else {
        currentField += ch;
      }
    }
  }

  currentRow.push(currentField);
  if (currentRow.some((cell) => cell.trim().length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

function escapeCsvField(value: string): string {
  if (
    value.includes('"') ||
    value.includes(",") ||
    value.includes("\n") ||
    value.includes("\r")
  ) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function normalizeDomain(raw: string): string | null {
  let cleaned = raw.trim();
  if (!cleaned) return null;

  // Strip surrounding quotes if present
  cleaned = cleaned.replace(/^["']+|["']+$/g, "").trim();
  if (!cleaned) return null;

  // Strip protocol
  cleaned = cleaned.replace(/^https?:\/\//i, "");

  // Drop path, query, hash
  cleaned = cleaned.split(/[/?#]/)[0]?.trim() ?? "";

  // Drop port if present
  cleaned = cleaned.split(":")[0]?.trim() ?? "";

  // Lowercase and strip trailing dot
  cleaned = cleaned.toLowerCase().replace(/\.+$/, "");

  // Basic hostname sanity check
  if (!cleaned || !cleaned.includes(".") || /\s/.test(cleaned)) {
    return null;
  }

  return cleaned;
}

function deduplicateAndCap(rawValues: string[]): {
  domains: string[];
  truncatedCount: number;
} {
  const seen = new Set<string>();
  const unique: string[] = [];

  for (const raw of rawValues) {
    const normalized = normalizeDomain(raw);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      unique.push(normalized);
    }
  }

  if (unique.length > MAX_DOMAINS) {
    return {
      domains: unique.slice(0, MAX_DOMAINS),
      truncatedCount: unique.length - MAX_DOMAINS,
    };
  }

  return { domains: unique, truncatedCount: 0 };
}

function renderTemplate(
  template: string,
  row: {
    domain: string;
    score: number | null;
    topGap: string | null;
    reportUrl: string | null;
  },
  origin: string
): string {
  const fullReportUrl = row.reportUrl
    ? row.reportUrl.startsWith("http")
      ? row.reportUrl
      : `${origin}${row.reportUrl}`
    : `${origin}/report/demo`;

  return template
    .replace(/\{\{\s*domain\s*\}\}/gi, row.domain)
    .replace(
      /\{\{\s*score\s*\}\}/gi,
      row.score !== null ? String(row.score) : "—"
    )
    .replace(
      /\{\{\s*top_gap\s*\}\}/gi,
      row.topGap ?? "AI crawler & schema opportunities"
    )
    .replace(/\{\{\s*report_url\s*\}\}/gi, fullReportUrl);
}

function StatusBadge({ status }: { status: QueueStatus }) {
  if (status === "scanning") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-[#F7B928] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#111111]">
        <Loader2 className="h-3 w-3 animate-spin" />
        Scanning
      </span>
    );
  }
  if (status === "done") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-emerald-900">
        <CheckCircle2 className="h-3 w-3" />
        Done
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-rose-100 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-rose-900">
        <AlertCircle className="h-3 w-3" />
        Error
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-sm border border-[#111111]/50 bg-[#FAF0E8] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#555555]">
      Pending
    </span>
  );
}

export default function ProspectingPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stopRequestedRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isRunningRef = useRef(false);

  const [workspace, setWorkspace] = useState<WorkspaceMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [rawInput, setRawInput] = useState("");
  const [inputNotice, setInputNotice] = useState<string | null>(null);
  const [queue, setQueue] = useState<ProspectRow[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const [subjectTemplate, setSubjectTemplate] = useState(
    DEFAULT_SUBJECT_TEMPLATE
  );
  const [bodyTemplate, setBodyTemplate] = useState(DEFAULT_BODY_TEMPLATE);
  const [selectedPreviewId, setSelectedPreviewId] = useState<string | null>(
    null
  );
  const [copiedRowId, setCopiedRowId] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    let active = true;
    async function verifyAuth() {
      try {
        const res = await fetch("/api/audits", { cache: "no-store" });
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          if (active) {
            setAuthError(json?.error || "Failed to load workspace.");
          }
          return;
        }
        if (active) {
          setOrigin(window.location.origin);
          setWorkspace({
            org: json.org,
            quota: json.quota,
            limits: json.limits,
          });
        }
      } catch {
        if (active) setAuthError("Network error loading workspace.");
      } finally {
        if (active) setLoading(false);
      }
    }
    verifyAuth();
    return () => {
      active = false;
      stopRequestedRef.current = true;
      abortControllerRef.current?.abort();
    };
  }, [router]);

  const completedRows = useMemo(
    () => queue.filter((row) => row.status === "done"),
    [queue]
  );
  const pendingRows = useMemo(
    () => queue.filter((row) => row.status === "pending"),
    [queue]
  );
  const processedCount = useMemo(
    () =>
      queue.filter((row) => row.status === "done" || row.status === "error")
        .length,
    [queue]
  );
  const progressPct =
    queue.length > 0 ? Math.round((processedCount / queue.length) * 100) : 0;

  const remainingQuota = useMemo(() => {
    if (!workspace) return null;
    return Math.max(
      0,
      workspace.limits.auditsPerMonth - workspace.quota.auditsUsed
    );
  }, [workspace]);

  const previewRow = useMemo(() => {
    if (selectedPreviewId) {
      const found = completedRows.find((r) => r.id === selectedPreviewId);
      if (found) return found;
    }
    return completedRows[0] ?? null;
  }, [completedRows, selectedPreviewId]);

  const populateQueueFromList = (rawValues: string[], sourceLabel: string) => {
    const { domains, truncatedCount } = deduplicateAndCap(rawValues);
    if (domains.length === 0) {
      setInputNotice(
        "No valid domains found. Enter one domain per line (e.g. acmerobotics.io)."
      );
      return;
    }

    const nextQueue: ProspectRow[] = domains.map((domain, index) => ({
      id: `${domain}-${index}-${Date.now()}`,
      domain,
      status: "pending",
      score: null,
      topGap: null,
      reportUrl: null,
      slug: null,
      error: null,
    }));

    setQueue(nextQueue);
    setSelectedPreviewId(null);
    setIsPaused(false);

    if (truncatedCount > 0) {
      setInputNotice(
        `Loaded ${domains.length} unique domains from ${sourceLabel}. ${truncatedCount} extra domain${truncatedCount === 1 ? "" : "s"} exceeded the ${MAX_DOMAINS}-domain batch cap and were skipped.`
      );
    } else {
      setInputNotice(
        `Loaded ${domains.length} unique domain${domains.length === 1 ? "" : "s"} from ${sourceLabel} into the queue.`
      );
    }
  };

  const handleLoadTextarea = () => {
    const lines = rawInput.split(/[\n,;]+/);
    populateQueueFromList(lines, "pasted list");
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const rows = parseCsvRows(text);
      if (rows.length === 0) {
        setInputNotice("The uploaded CSV file appears to be empty.");
        return;
      }

      const firstRow = rows[0] ?? [];
      const headerIdx = firstRow.findIndex((cell) => {
        const key = cell.trim().toLowerCase();
        return key === "domain" || key === "url" || key === "website";
      });

      const columnIndex = headerIdx >= 0 ? headerIdx : 0;
      const dataRows = headerIdx >= 0 ? rows.slice(1) : rows;
      const extracted = dataRows.map((row) => row[columnIndex] ?? "");

      setRawInput(
        extracted
          .map((item) => normalizeDomain(item))
          .filter((item): item is string => Boolean(item))
          .slice(0, MAX_DOMAINS)
          .join("\n")
      );
      populateQueueFromList(extracted, file.name);
    } catch {
      setInputNotice("Could not read the CSV file. Please try another file.");
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleResetQueue = () => {
    if (isRunningRef.current) {
      stopRequestedRef.current = true;
      abortControllerRef.current?.abort();
    }
    setQueue([]);
    setRawInput("");
    setInputNotice(null);
    setIsPaused(false);
    setSelectedPreviewId(null);
  };

  const runQueueSequentially = async () => {
    if (isRunningRef.current) return;

    const toScan = queue.filter((row) => row.status === "pending");
    if (toScan.length === 0) return;

    isRunningRef.current = true;
    stopRequestedRef.current = false;
    setIsRunning(true);
    setIsPaused(false);

    try {
      for (const item of toScan) {
        if (stopRequestedRef.current) {
          setIsPaused(true);
          break;
        }

        // Mark current row as scanning
        setQueue((prev) =>
          prev.map((row) =>
            row.id === item.id ? { ...row, status: "scanning", error: null } : row
          )
        );

        const controller = new AbortController();
        abortControllerRef.current = controller;

        try {
          const res = await fetch("/api/prospecting/scan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ domain: item.domain }),
            signal: controller.signal,
          });

          if (res.status === 401) {
            router.replace("/login");
            return;
          }

          const json = await res.json().catch(() => ({}));

          if (!res.ok) {
            const errMsg =
              typeof json?.error === "string"
                ? json.error
                : `Scan failed (HTTP ${res.status})`;
            setQueue((prev) =>
              prev.map((row) =>
                row.id === item.id
                  ? { ...row, status: "error", error: errMsg }
                  : row
              )
            );
            continue;
          }

          const resolvedSlug = String(json?.slug ?? "");
          const resolvedReportUrl =
            typeof json?.reportUrl === "string"
              ? json.reportUrl
              : resolvedSlug
                ? `/report/${resolvedSlug}`
                : null;

          setQueue((prev) =>
            prev.map((row) =>
              row.id === item.id
                ? {
                    ...row,
                    status: "done",
                    domain:
                      typeof json?.domain === "string" && json.domain
                        ? json.domain
                        : row.domain,
                    score:
                      typeof json?.overallScore === "number"
                        ? json.overallScore
                        : null,
                    topGap:
                      typeof json?.topGap === "string" ? json.topGap : null,
                    reportUrl: resolvedReportUrl,
                    slug: resolvedSlug || null,
                    error: null,
                  }
                : row
            )
          );

          // Keep remaining audit quota display accurate
          setWorkspace((prev) => {
            if (!prev) return prev;
            const nextUsed =
              typeof json?.quota?.used === "number"
                ? json.quota.used
                : prev.quota.auditsUsed + 1;
            return {
              ...prev,
              quota: { ...prev.quota, auditsUsed: nextUsed },
            };
          });
        } catch (err) {
          if (err instanceof DOMException && err.name === "AbortError") {
            // Reset interrupted row back to pending so user can Resume cleanly
            setQueue((prev) =>
              prev.map((row) =>
                row.id === item.id
                  ? { ...row, status: "pending", error: null }
                  : row
              )
            );
            setIsPaused(true);
            break;
          }

          setQueue((prev) =>
            prev.map((row) =>
              row.id === item.id
                ? {
                    ...row,
                    status: "error",
                    error:
                      err instanceof Error
                        ? err.message
                        : "Network error during scan",
                  }
                : row
            )
          );
        } finally {
          abortControllerRef.current = null;
        }
      }
    } finally {
      isRunningRef.current = false;
      setIsRunning(false);
    }
  };

  const handlePause = () => {
    stopRequestedRef.current = true;
    abortControllerRef.current?.abort();
  };

  const handleCopyEmail = async (row: ProspectRow) => {
    const activeOrigin = origin || window.location.origin;
    const subject = renderTemplate(subjectTemplate, row, activeOrigin);
    const body = renderTemplate(bodyTemplate, row, activeOrigin);
    const fullText = `Subject: ${subject}\n\n${body}`;

    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedRowId(row.id);
      window.setTimeout(() => {
        setCopiedRowId((prev) => (prev === row.id ? null : prev));
      }, 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleExportCsv = () => {
    if (completedRows.length === 0) return;

    const activeOrigin = origin || window.location.origin;
    const header = [
      "domain",
      "score",
      "top_gap",
      "report_url",
      "email_subject",
      "email_body",
    ];

    const lines = [header.join(",")];

    for (const row of completedRows) {
      const fullReportUrl = row.reportUrl
        ? row.reportUrl.startsWith("http")
          ? row.reportUrl
          : `${activeOrigin}${row.reportUrl}`
        : "";
      const subject = renderTemplate(subjectTemplate, row, activeOrigin);
      const body = renderTemplate(bodyTemplate, row, activeOrigin);

      lines.push(
        [
          row.domain,
          row.score !== null ? String(row.score) : "",
          row.topGap ?? "",
          fullReportUrl,
          subject,
          body,
        ]
          .map(escapeCsvField)
          .join(",")
      );
    }

    const blob = new Blob([lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `geo-prospecting-outreach-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderedPreviewSubject = previewRow
    ? renderTemplate(subjectTemplate, previewRow, origin || "https://yourdomain.com")
    : renderTemplate(
        subjectTemplate,
        {
          domain: "acmerobotics.io",
          score: 62,
          topGap: "GPTBot blocked",
          reportUrl: "/report/demo",
        },
        origin || "https://yourdomain.com"
      );

  const renderedPreviewBody = previewRow
    ? renderTemplate(bodyTemplate, previewRow, origin || "https://yourdomain.com")
    : renderTemplate(
        bodyTemplate,
        {
          domain: "acmerobotics.io",
          score: 62,
          topGap: "GPTBot blocked",
          reportUrl: "/report/demo",
        },
        origin || "https://yourdomain.com"
      );

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF1EA] text-[#111111]">
      <Navbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 space-y-8">
        {loading ? (
          <div className="flex items-center justify-center py-24 text-sm text-[#555555]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#A8382B]" />
            Loading prospecting studio...
          </div>
        ) : authError ? (
          <div className="rounded-md border border-[#111111] bg-rose-50 p-4 text-sm font-medium text-rose-800">
            {authError}
          </div>
        ) : workspace ? (
          <>
            {/* Workspace Header */}
            <div className="flex flex-col gap-4 border-b border-[#111111] pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#A8382B] hover:underline"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>Back to Dashboard</span>
                </Link>
                <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#111111]">
                  Bulk Prospecting &amp; Cold Pitch Generator
                </h1>
                <p className="mt-1 text-xs text-[#555555]">
                  Upload a CSV or paste up to {MAX_DOMAINS} domains, audit them
                  sequentially, and export personalized cold outreach ready for
                  Gmail, Instantly, or Smartlead.
                </p>
              </div>

              <div className="shrink-0 rounded-md border border-[#111111] bg-white px-4 py-2.5 text-right">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#555555]">
                  Monthly Audit Quota Remaining
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#111111]">
                  {remainingQuota} / {workspace.limits.auditsPerMonth}{" "}
                  <span className="text-xs font-normal text-[#555555]">
                    ({workspace.quota.auditsUsed} used)
                  </span>
                </div>
              </div>
            </div>

            {/* Input Panel */}
            <section className="rounded-md border border-[#111111] bg-white p-5 space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#111111]">
                    1. Load Prospect Domains
                  </h2>
                  <p className="text-xs text-[#555555]">
                    CSV files support{" "}
                    <code className="rounded bg-[#FAF0E8] px-1 font-mono text-[11px] text-[#111111]">
                      domain
                    </code>{" "}
                    or{" "}
                    <code className="rounded bg-[#FAF0E8] px-1 font-mono text-[11px] text-[#111111]">
                      url
                    </code>{" "}
                    column headers (falls back to column 1). Maximum{" "}
                    {MAX_DOMAINS} domains per batch.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleCsvUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isRunning}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-[#FAF0E8] px-3 py-2 text-xs font-semibold text-[#111111] hover:bg-[#F7B928] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetQueue}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-white px-3 py-2 text-xs font-semibold text-[#111111] hover:bg-[#FAF0E8] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              <textarea
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                disabled={isRunning}
                rows={4}
                placeholder={`acmerobotics.io\nhttps://example.com/pricing\nlinear.app`}
                className="w-full rounded-md border border-[#111111] bg-[#FAF0E8] p-3 font-mono text-xs text-[#111111] placeholder:text-[#666666] focus:border-[#A8382B] focus:bg-white focus:outline-none disabled:opacity-60"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#555555]">
                  {inputNotice ? (
                    <span className="font-medium text-[#111111]">
                      {inputNotice}
                    </span>
                  ) : (
                    <span>
                      Duplicates and protocols (<code>https://</code>) are
                      automatically cleaned.
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleLoadTextarea}
                  disabled={isRunning || !rawInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-[#111111] px-4 py-2 text-xs font-semibold text-[#FBF1EA] hover:bg-[#2a2a2a] disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <span>Prepare Queue</span>
                </button>
              </div>
            </section>

            {/* Sequential Scan Queue */}
            <section className="rounded-md border border-[#111111] bg-white overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-[#111111] bg-[#FAF0E8] p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-bold text-[#111111]">
                    2. Sequential Audit Queue
                  </h2>
                  <p className="font-mono text-[11px] text-[#555555]">
                    Scans one domain at a time to protect rate limits &amp; quota
                    accuracy.{" "}
                    <span className="font-bold text-[#111111]">
                      {processedCount} / {queue.length}
                    </span>{" "}
                    processed ({progressPct}%)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isRunning ? (
                    <button
                      type="button"
                      onClick={handlePause}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-[#F7B928] px-4 py-2 text-xs font-bold text-[#111111] hover:bg-[#e5aa1d] transition-colors cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      <span>Pause / Stop</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={runQueueSequentially}
                      disabled={pendingRows.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-[#A8382B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8F2E23] disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>
                        {isPaused && pendingRows.length > 0
                          ? "Resume Bulk Audit"
                          : "Run Bulk Audit"}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={completedRows.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-white px-3.5 py-2 text-xs font-semibold text-[#111111] hover:bg-[#F7B928] disabled:cursor-not-allowed disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export Outreach CSV ({completedRows.length})</span>
                  </button>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="h-2.5 w-full bg-[#FAF0E8] border-b border-[#111111]/20">
                <div
                  className="h-full bg-[#A8382B] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {queue.length === 0 ? (
                <div className="px-6 py-12 text-center text-xs text-[#555555]">
                  No prospects queued yet. Upload a CSV or paste domains above
                  and click <strong>Prepare Queue</strong>.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#111111] bg-[#111111] font-mono text-[11px] uppercase tracking-wider text-[#FBF1EA]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Domain</th>
                        <th className="px-4 py-3 font-semibold">GEO Score</th>
                        <th className="px-4 py-3 font-semibold">Top Gap</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#111111]/15">
                      {queue.map((row) => {
                        const band =
                          row.score !== null
                            ? getScoreBand(row.score, 100)
                            : null;
                        const isSelected = previewRow?.id === row.id;

                        return (
                          <tr
                            key={row.id}
                            onClick={() => {
                              if (row.status === "done") {
                                setSelectedPreviewId(row.id);
                              }
                            }}
                            className={`transition-colors ${
                              isSelected
                                ? "bg-[#F7B928]/15"
                                : "hover:bg-[#FAF0E8]/60"
                            } ${row.status === "done" ? "cursor-pointer" : ""}`}
                          >
                            <td className="px-4 py-3 font-mono text-xs font-bold text-[#111111]">
                              {row.domain}
                            </td>
                            <td className="px-4 py-3">
                              {row.score !== null && band ? (
                                <span
                                  className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-bold tabular-nums ${band.badge}`}
                                >
                                  {row.score} / 100
                                </span>
                              ) : (
                                <span className="font-mono text-xs text-[#777777]">
                                  —
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs text-[#333333] max-w-[260px]">
                              {row.status === "error" && row.error ? (
                                <span
                                  title={row.error}
                                  className="font-medium text-rose-800"
                                >
                                  {row.error}
                                </span>
                              ) : (
                                row.topGap ?? (
                                  <span className="font-mono text-[#777777]">
                                    —
                                  </span>
                                )
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={row.status} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              {row.status === "done" ? (
                                <div
                                  className="inline-flex items-center gap-2"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {row.reportUrl && (
                                    <Link
                                      href={row.reportUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-[#FAF0E8] px-2.5 py-1 text-xs font-semibold text-[#111111] hover:bg-[#111111] hover:text-[#FBF1EA] transition-colors"
                                    >
                                      <span>Report</span>
                                      <ExternalLink className="h-3 w-3" />
                                    </Link>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleCopyEmail(row)}
                                    className="inline-flex items-center gap-1 rounded-sm border border-[#111111] bg-[#A8382B] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#8F2E23] transition-colors cursor-pointer"
                                  >
                                    {copiedRowId === row.id ? (
                                      <>
                                        <Check className="h-3 w-3" />
                                        <span>Copied!</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3 w-3" />
                                        <span>Copy Email</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              ) : (
                                <span className="font-mono text-[11px] text-[#777777]">
                                  —
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Personalized Cold Pitch Generator */}
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7 rounded-md border border-[#111111] bg-white p-5 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#111111]">
                    3. Cold Email Pitch Template
                  </h2>
                  <p className="mt-0.5 text-xs text-[#555555]">
                    Use variables:{" "}
                    <code className="rounded bg-[#FAF0E8] px-1 font-mono text-[11px] text-[#111111]">
                      {"{{domain}}"}
                    </code>
                    ,{" "}
                    <code className="rounded bg-[#FAF0E8] px-1 font-mono text-[11px] text-[#111111]">
                      {"{{score}}"}
                    </code>
                    ,{" "}
                    <code className="rounded bg-[#FAF0E8] px-1 font-mono text-[11px] text-[#111111]">
                      {"{{top_gap}}"}
                    </code>
                    ,{" "}
                    <code className="rounded bg-[#FAF0E8] px-1 font-mono text-[11px] text-[#111111]">
                      {"{{report_url}}"}
                    </code>
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pitch-subject"
                    className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]"
                  >
                    Email Subject
                  </label>
                  <input
                    id="pitch-subject"
                    type="text"
                    value={subjectTemplate}
                    onChange={(e) => setSubjectTemplate(e.target.value)}
                    className="w-full rounded-md border border-[#111111] bg-[#FAF0E8] px-3 py-2 font-mono text-xs text-[#111111] focus:border-[#A8382B] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pitch-body"
                    className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]"
                  >
                    Plain-Text Email Body (~75 words)
                  </label>
                  <textarea
                    id="pitch-body"
                    rows={10}
                    value={bodyTemplate}
                    onChange={(e) => setBodyTemplate(e.target.value)}
                    className="w-full rounded-md border border-[#111111] bg-[#FAF0E8] p-3 font-mono text-xs leading-relaxed text-[#111111] focus:border-[#A8382B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="lg:col-span-5 rounded-md border border-[#111111] bg-white overflow-hidden flex flex-col">
                <div className="flex items-center justify-between gap-2 border-b border-[#111111] bg-[#FAF0E8] px-4 py-3">
                  <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
                    <Mail className="h-3.5 w-3.5 text-[#A8382B]" />
                    <span>Live Pitch Preview</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#555555] truncate max-w-[160px]">
                    {previewRow ? previewRow.domain : "Sample preview"}
                  </span>
                </div>

                <div className="p-4 flex-1 space-y-3">
                  <div className="rounded-sm border border-[#111111]/25 bg-[#FAF0E8] px-3 py-2 text-xs">
                    <span className="font-mono font-bold uppercase text-[#555555] mr-1.5">
                      Subject:
                    </span>
                    <span className="font-semibold text-[#111111]">
                      {renderedPreviewSubject}
                    </span>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-sm border border-[#111111]/25 bg-white p-3 font-sans text-xs leading-relaxed text-[#222222]">
                    {renderedPreviewBody}
                  </pre>
                </div>

                {previewRow && (
                  <div className="border-t border-[#111111]/15 bg-[#FAF0E8] px-4 py-3 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#555555]">
                      Click any completed row to preview.
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyEmail(previewRow)}
                      className="inline-flex items-center gap-1.5 rounded-sm border border-[#111111] bg-[#A8382B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#8F2E23] transition-colors cursor-pointer"
                    >
                      {copiedRowId === previewRow.id ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy This Email</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
