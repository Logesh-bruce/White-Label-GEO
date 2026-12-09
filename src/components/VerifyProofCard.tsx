import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import type { AuditDiffSummary } from "@/db/schema";

/**
 * Executive Before -> After Proof Card displaying verified score delta and remediations.
 */
export function VerifyProofCard({ diff }: { diff: AuditDiffSummary }) {
  const isPositive = diff.scoreDelta > 0;
  const isNeutral = diff.scoreDelta === 0;
  const deltaText =
    diff.scoreDelta > 0
      ? `+${diff.scoreDelta} pts`
      : `${diff.scoreDelta} pts`;

  const deltaBadgeClass = isPositive
    ? "border-[#111111] bg-[#F7B928] text-[#111111] print:border-[#111111] print:bg-[#F7B928] print:text-[#111111]"
    : isNeutral
      ? "border-[#111111] bg-[#FAF0E8] text-[#111111] print:border-slate-300 print:bg-slate-100 print:text-slate-700"
      : "border-[#111111] bg-rose-100 text-rose-900 print:border-rose-300 print:bg-rose-50 print:text-rose-700";

  const hasVerifiedFixes =
    diff.fixedBots.length > 0 ||
    diff.fixedSchemas.length > 0 ||
    diff.llmsTxtFixed;

  return (
    <section className="print-card rounded-md border border-[#111111] bg-white p-5 sm:p-6 print:border-[#111111]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-800 print:text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Verified Remediation Proof</span>
          </div>
          <h2 className="font-display text-lg font-bold text-[#111111] print-text-dark">
            Before &rarr; After GEO Verification
          </h2>
          <p className="font-mono text-xs text-[#555555] print-text-muted">
            Verified on {new Date(diff.verifiedAt).toLocaleDateString()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="print-surface flex items-center gap-3 rounded-md border border-[#111111] bg-[#FAF0E8] px-4 py-2.5 print:border-[#111111]">
            <div className="text-center">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#555555] print-text-muted">
                Before
              </div>
              <div className="text-xl font-bold tabular-nums text-[#555555] print-text-muted">
                {diff.previousScore}
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[#111111] print-text-muted" />
            <div className="text-center">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#555555] print-text-muted">
                After
              </div>
              <div className="text-xl font-bold tabular-nums text-[#111111] print-text-dark">
                {diff.newScore}
              </div>
            </div>
          </div>

          <span
            className={`inline-flex items-center rounded-sm border px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${deltaBadgeClass}`}
          >
            {deltaText}
          </span>
        </div>
      </div>

      {hasVerifiedFixes ? (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-[#111111]/20 pt-4 print:border-slate-300">
          {diff.fixedBots.map((bot) => (
            <span
              key={`bot-${bot}`}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#111111] bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-900 print:border-emerald-300 print:bg-emerald-50 print:text-emerald-800"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Unblocked: {bot}</span>
            </span>
          ))}
          {diff.fixedSchemas.map((schema) => (
            <span
              key={`schema-${schema}`}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#111111] bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-900 print:border-emerald-300 print:bg-emerald-50 print:text-emerald-800"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Schema: {schema}</span>
            </span>
          ))}
          {diff.llmsTxtFixed && (
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#111111] bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-900 print:border-emerald-300 print:bg-emerald-50 print:text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>llms.txt Deployed</span>
            </span>
          )}
        </div>
      ) : (
        <p className="mt-4 border-t border-[#111111]/20 pt-3 text-xs text-[#555555] print:border-slate-300 print-text-muted">
          Re-scan completed against baseline audit.
        </p>
      )}
    </section>
  );
}
