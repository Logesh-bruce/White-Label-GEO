import crypto from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { organizations, type PlanTier, usageQuotas } from "@/db/schema";

export type PlanLimits = {
  auditsPerMonth: number;
  rewritesPerMonth: number;
  citationChecksPerMonth: number;
  whiteLabelEnabled: boolean;
  citationsEnabled: boolean;
  maxPagesPerAudit: number;
};

export type QuotaMetric = "audits" | "rewrites" | "citation_checks";

export type UsageQuotaSnapshot = {
  orgId: string;
  billingPeriod: string;
  planTier: PlanTier;
  auditsUsed: number;
  rewritesUsed: number;
  citationChecksUsed: number;
  limits: PlanLimits;
};

export type ConsumeQuotaResult = {
  allowed: boolean;
  remaining: number;
  limit: number;
  used: number;
};

/**
 * Authoritative feature and monthly usage limits per subscription plan tier.
 */
export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  FREE_TEASER: {
    auditsPerMonth: 3,
    rewritesPerMonth: 2,
    citationChecksPerMonth: 0,
    whiteLabelEnabled: false,
    citationsEnabled: false,
    maxPagesPerAudit: 3,
  },
  SOLO: {
    auditsPerMonth: 25,
    rewritesPerMonth: 25,
    citationChecksPerMonth: 10,
    whiteLabelEnabled: false,
    citationsEnabled: true,
    maxPagesPerAudit: 8,
  },
  AGENCY: {
    auditsPerMonth: 150,
    rewritesPerMonth: 150,
    citationChecksPerMonth: 60,
    whiteLabelEnabled: true,
    citationsEnabled: true,
    maxPagesPerAudit: 8,
  },
  AGENCY_PRO: {
    auditsPerMonth: 500,
    rewritesPerMonth: 500,
    citationChecksPerMonth: 250,
    whiteLabelEnabled: true,
    citationsEnabled: true,
    maxPagesPerAudit: 8,
  },
};

const METRIC_CONFIG = {
  audits: {
    column: usageQuotas.auditsUsed,
    field: "auditsUsed" as const,
    limitKey: "auditsPerMonth" as const,
  },
  rewrites: {
    column: usageQuotas.rewritesUsed,
    field: "rewritesUsed" as const,
    limitKey: "rewritesPerMonth" as const,
  },
  citation_checks: {
    column: usageQuotas.citationChecksUsed,
    field: "citationChecksUsed" as const,
    limitKey: "citationChecksPerMonth" as const,
  },
} as const;

/**
 * Returns the plan limits for a given subscription tier.
 */
export function getPlanLimits(planTier: PlanTier): PlanLimits {
  return PLAN_LIMITS[planTier] ?? PLAN_LIMITS.FREE_TEASER;
}

/**
 * Returns whether the given plan tier unlocks white-label branding and custom domains.
 */
export function canUseWhiteLabel(planTier: PlanTier): boolean {
  return getPlanLimits(planTier).whiteLabelEnabled;
}

/**
 * Returns whether the given plan tier unlocks live AI citation checks.
 */
export function canRunCitationChecks(planTier: PlanTier): boolean {
  return getPlanLimits(planTier).citationsEnabled;
}

/**
 * Formats a Date into the UTC billing period string `"YYYY-MM"`.
 */
export function getCurrentBillingPeriod(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * Computes non-negative remaining quota given a plan limit and current usage.
 */
export function checkRemainingQuota(limit: number, used: number): number {
  if (limit <= 0) {
    return 0;
  }
  const safeUsed = Math.max(0, used);
  return Math.max(0, limit - safeUsed);
}

async function ensureQuotaRow(orgId: string, billingPeriod: string): Promise<void> {
  await db
    .insert(usageQuotas)
    .values({
      id: crypto.randomUUID(),
      orgId,
      billingPeriod,
      auditsUsed: 0,
      rewritesUsed: 0,
      citationChecksUsed: 0,
    })
    .onConflictDoNothing({
      target: [usageQuotas.orgId, usageQuotas.billingPeriod],
    });
}

/**
 * Ensures a monthly `usage_quotas` row exists for the organization and returns
 * its current usage alongside its plan limits.
 */
export async function getUsageQuota(
  orgId: string,
  billingPeriod: string = getCurrentBillingPeriod()
): Promise<UsageQuotaSnapshot> {
  await ensureQuotaRow(orgId, billingPeriod);

  const [org] = await db
    .select({ planTier: organizations.planTier })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .limit(1);

  const planTier: PlanTier = org?.planTier ?? "FREE_TEASER";
  const limits = getPlanLimits(planTier);

  const [row] = await db
    .select({
      auditsUsed: usageQuotas.auditsUsed,
      rewritesUsed: usageQuotas.rewritesUsed,
      citationChecksUsed: usageQuotas.citationChecksUsed,
    })
    .from(usageQuotas)
    .where(
      and(
        eq(usageQuotas.orgId, orgId),
        eq(usageQuotas.billingPeriod, billingPeriod)
      )
    )
    .limit(1);

  return {
    orgId,
    billingPeriod,
    planTier,
    auditsUsed: row?.auditsUsed ?? 0,
    rewritesUsed: row?.rewritesUsed ?? 0,
    citationChecksUsed: row?.citationChecksUsed ?? 0,
    limits,
  };
}

/**
 * Atomically increments a metered quota counter in PostgreSQL only if
 * `current + amount <= limit`, preventing race-condition overages.
 */
export async function consumeQuota(
  orgId: string,
  planTier: PlanTier,
  metric: QuotaMetric,
  amount: number = 1
): Promise<ConsumeQuotaResult> {
  const safeAmount = Math.max(1, Math.floor(amount));
  const billingPeriod = getCurrentBillingPeriod();
  const limits = getPlanLimits(planTier);
  const config = METRIC_CONFIG[metric];
  const limit = limits[config.limitKey];

  await ensureQuotaRow(orgId, billingPeriod);

  if (limit <= 0) {
    const [current] = await db
      .select({ value: config.column })
      .from(usageQuotas)
      .where(
        and(
          eq(usageQuotas.orgId, orgId),
          eq(usageQuotas.billingPeriod, billingPeriod)
        )
      )
      .limit(1);

    return {
      allowed: false,
      remaining: 0,
      limit,
      used: current?.value ?? 0,
    };
  }

  const updated = await db
    .update(usageQuotas)
    .set({
      [config.field]: sql`${config.column} + ${safeAmount}`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(usageQuotas.orgId, orgId),
        eq(usageQuotas.billingPeriod, billingPeriod),
        sql`${config.column} + ${safeAmount} <= ${limit}`
      )
    )
    .returning({
      auditsUsed: usageQuotas.auditsUsed,
      rewritesUsed: usageQuotas.rewritesUsed,
      citationChecksUsed: usageQuotas.citationChecksUsed,
    });

  if (updated.length > 0) {
    const used = updated[0][config.field];
    return {
      allowed: true,
      remaining: checkRemainingQuota(limit, used),
      limit,
      used,
    };
  }

  const [current] = await db
    .select({ value: config.column })
    .from(usageQuotas)
    .where(
      and(
        eq(usageQuotas.orgId, orgId),
        eq(usageQuotas.billingPeriod, billingPeriod)
      )
    )
    .limit(1);

  const used = current?.value ?? 0;
  return {
    allowed: false,
    remaining: checkRemainingQuota(limit, used),
    limit,
    used,
  };
}

/**
 * Refunds previously consumed quota when a downstream scan or AI request fails,
 * clamping at 0 so failed operations never miscount monthly usage.
 */
export async function refundQuota(
  orgId: string,
  metric: QuotaMetric,
  amount: number = 1
): Promise<void> {
  const safeAmount = Math.max(1, Math.floor(amount));
  const billingPeriod = getCurrentBillingPeriod();
  const config = METRIC_CONFIG[metric];

  try {
    await db
      .update(usageQuotas)
      .set({
        [config.field]: sql`GREATEST(0, ${config.column} - ${safeAmount})`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(usageQuotas.orgId, orgId),
          eq(usageQuotas.billingPeriod, billingPeriod)
        )
      );
  } catch (err) {
    console.error("[quotas] Failed to refund quota:", err);
  }
}
