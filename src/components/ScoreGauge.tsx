import type { CategoryScoresJson } from "@/db/schema";

export const CATEGORY_META: ReadonlyArray<{
  key: keyof CategoryScoresJson;
  label: string;
  description: string;
}> = [
  {
    key: "aiCrawlerAccess",
    label: "AI Crawler Access",
    description: "robots.txt permissions & bot crawlability",
  },
  {
    key: "llmDiscoveryStructure",
    label: "LLM Discovery & Structure",
    description: "llms.txt, sitemaps & semantic hierarchy",
  },
  {
    key: "entitySchemaMarkup",
    label: "Entity & Schema Markup",
    description: "JSON-LD Organization, FAQ & entity links",
  },
  {
    key: "citabilityAnswerDensity",
    label: "Citability & Answer Density",
    description: "Direct Q&A formatting & factual density",
  },
];

export function getScoreBand(score: number, max: number = 100) {
  const pct = max > 0 ? (score / max) * 100 : 0;
  if (pct >= 75) {
    return {
      label: "Strong",
      stroke: "#10b981",
      bar: "bg-emerald-500",
      text: "text-emerald-400 print:text-emerald-700",
      badge:
        "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 print:bg-emerald-50 print:text-emerald-700 print:border-emerald-200",
    };
  }
  if (pct >= 50) {
    return {
      label: "Moderate",
      stroke: "#6366f1",
      bar: "bg-indigo-500",
      text: "text-indigo-400 print:text-indigo-700",
      badge:
        "bg-indigo-500/10 text-indigo-400 border-indigo-500/20 print:bg-indigo-50 print:text-indigo-700 print:border-indigo-200",
    };
  }
  if (pct >= 30) {
    return {
      label: "Needs Work",
      stroke: "#f59e0b",
      bar: "bg-amber-500",
      text: "text-amber-400 print:text-amber-700",
      badge:
        "bg-amber-500/10 text-amber-400 border-amber-500/20 print:bg-amber-50 print:text-amber-700 print:border-amber-200",
    };
  }
  return {
    label: "Critical",
    stroke: "#f43f5e",
    bar: "bg-rose-500",
    text: "text-rose-400 print:text-rose-700",
    badge:
      "bg-rose-500/10 text-rose-400 border-rose-500/20 print:bg-rose-50 print:text-rose-700 print:border-rose-200",
  };
}

export function OverallScoreGauge({
  score,
  size = 132,
  accentColor,
}: {
  score: number;
  size?: number;
  accentColor?: string | null;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;
  const band = getScoreBand(clamped, 100);
  const strokeColor = accentColor || band.stroke;

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          aria-label={`Overall GEO Score ${clamped} out of 100`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-slate-800/90 print:text-slate-200"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold tracking-tight tabular-nums text-white print-text-dark">
            {clamped}
          </span>
          <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-400 print-text-muted">
            / 100
          </span>
        </div>
      </div>
      <span
        className={`mt-2.5 inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11px] font-medium tracking-wide ${band.badge}`}
      >
        {band.label} Readiness
      </span>
    </div>
  );
}

export function CategoryScoreGrid({
  scores,
}: {
  scores: CategoryScoresJson;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {CATEGORY_META.map((cat) => {
        const raw = scores?.[cat.key] ?? 0;
        const val = Math.max(0, Math.min(25, Math.round(raw)));
        const pct = Math.round((val / 25) * 100);
        const band = getScoreBand(val, 25);

        return (
          <div
            key={cat.key}
            className="print-card rounded-lg border border-slate-800/90 bg-[#0f1523] p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold tracking-tight text-slate-100 print-text-dark">
                  {cat.label}
                </h3>
                <p className="mt-1 text-xs leading-snug text-slate-400 print-text-muted">
                  {cat.description}
                </p>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <span className="text-lg font-bold text-white print-text-dark">
                  {val}
                </span>
                <span className="font-mono text-xs text-slate-500 print-text-muted">
                  /25
                </span>
              </div>
            </div>
            <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90 print:bg-slate-200">
              <div
                className={`h-full rounded-full ${band.bar}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
