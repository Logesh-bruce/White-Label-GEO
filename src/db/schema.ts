import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Subscription plan tiers for White-Label GEO organizations.
 */
export const planTierEnum = pgEnum("plan_tier", [
  "FREE_TEASER",
  "SOLO",
  "AGENCY",
  "AGENCY_PRO",
]);

export type PlanTier = (typeof planTierEnum.enumValues)[number];

/**
 * Typed JSON payloads stored in `audits` and `security_logs`.
 */
export type CategoryScoresJson = Record<string, number>;

export type CrawlerStatusEntry = {
  crawler: string;
  allowed: boolean;
  rule?: string;
};

export type AuditFinding = {
  id: string;
  category: string;
  severity: "critical" | "warning" | "info" | "pass";
  title: string;
  description: string;
  url?: string;
  recommendation?: string;
};

export type AutofixArtifact = {
  type: string;
  filename: string;
  content: string;
  description?: string;
};

export type RewriteResult = {
  url: string;
  section: string;
  originalText: string;
  rewrittenText: string;
  rationale?: string;
};

export type CitationResult = {
  query: string;
  engine: string;
  cited: boolean;
  position?: number;
  snippet?: string;
  sources?: string[];
};

export type SecurityLogMetadata = Record<string, unknown>;

export type AuditDiffSummary = {
  previousScore: number;
  newScore: number;
  scoreDelta: number;
  fixedBots: string[];
  fixedSchemas: string[];
  llmsTxtFixed: boolean;
  verifiedAt: string;
};

export type LeadStatus = "new" | "contacted" | "closed";

export type CitationSourceType =
  | "listicle"
  | "directory"
  | "forum"
  | "review"
  | "blog";

export type CitationOutreachStatus =
  | "to_pitch"
  | "pitched"
  | "listed"
  | "ignored";

/**
 * Better Auth: Users table (includes `marketing_consent` for India DPDP compliance).
 */
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  marketingConsent: boolean("marketing_consent").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Better Auth Organization plugin: Organizations (tenants) with billing & white-label branding.
 */
export const organizations = pgTable(
  "organizations",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    logo: text("logo"),
    metadata: text("metadata"),
    planTier: planTierEnum("plan_tier").notNull().default("FREE_TEASER"),
    billingCustomerId: text("billing_customer_id"),
    billingSubscriptionId: text("billing_subscription_id"),
    subscriptionStatus: text("subscription_status"),
    brandName: text("brand_name"),
    brandLogoUrl: text("brand_logo_url"),
    brandColor: text("brand_color"),
    brandCtaText: text("brand_cta_text"),
    brandCtaUrl: text("brand_cta_url"),
    customDomain: text("custom_domain").unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("organizations_billing_customer_idx").on(table.billingCustomerId),
  ]
);

/**
 * Better Auth: Sessions table with active organization tracking.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    activeOrganizationId: text("active_organization_id").references(
      () => organizations.id,
      { onDelete: "set null" }
    ),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)]
);

/**
 * Better Auth: OAuth / credential accounts linked to users.
 */
export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("accounts_user_id_idx").on(table.userId)]
);

/**
 * Better Auth: Email/magic-link/OTP verification tokens.
 */
export const verifications = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [index("verifications_identifier_idx").on(table.identifier)]
);

/**
 * Better Auth Organization plugin: Organization memberships.
 */
export const members = pgTable(
  "members",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("members_org_user_uidx").on(table.organizationId, table.userId),
    index("members_user_id_idx").on(table.userId),
  ]
);

/**
 * Better Auth Organization plugin: Pending organization invitations.
 */
export const invitations = pgTable(
  "invitations",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role"),
    status: text("status").notNull().default("pending"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    inviterId: text("inviter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("invitations_org_email_idx").on(table.organizationId, table.email),
  ]
);

/**
 * Monthly metered usage quotas per organization ("YYYY-MM").
 */
export const usageQuotas = pgTable(
  "usage_quotas",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    billingPeriod: text("billing_period").notNull(),
    auditsUsed: integer("audits_used").notNull().default(0),
    rewritesUsed: integer("rewrites_used").notNull().default(0),
    citationChecksUsed: integer("citation_checks_used").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("usage_quotas_org_period_uidx").on(
      table.orgId,
      table.billingPeriod
    ),
  ]
);

/**
 * GEO audit results (nullable `org_id` for anonymous free teaser audits).
 */
export const audits = pgTable(
  "audits",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    publicSlug: text("public_slug").notNull().unique(),
    targetUrl: text("target_url").notNull(),
    domain: text("domain").notNull(),
    overallScore: integer("overall_score").notNull(),
    pagesScanned: integer("pages_scanned").notNull().default(1),
    categoryScoresJson: jsonb("category_scores_json")
      .$type<CategoryScoresJson>()
      .notNull(),
    crawlerStatusJson: jsonb("crawler_status_json")
      .$type<CrawlerStatusEntry[]>()
      .notNull(),
    findingsJson: jsonb("findings_json").$type<AuditFinding[]>().notNull(),
    autofixJson: jsonb("autofix_json").$type<AutofixArtifact[]>().notNull(),
    rewritesJson: jsonb("rewrites_json").$type<RewriteResult[]>(),
    citationResultsJson: jsonb("citation_results_json").$type<
      CitationResult[]
    >(),
    previousAuditId: text("previous_audit_id"),
    diffSummaryJson: jsonb("diff_summary_json").$type<AuditDiffSummary>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("audits_org_id_idx").on(table.orgId),
    index("audits_domain_idx").on(table.domain),
    index("audits_created_at_idx").on(table.createdAt),
  ]
);

/**
 * IP-based rate limiting for unauthenticated teaser audits.
 */
export const teaserRateLimits = pgTable(
  "teaser_rate_limits",
  {
    id: text("id").primaryKey(),
    ipHash: text("ip_hash").notNull().unique(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    requestCount: integer("request_count").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("teaser_rate_limits_window_idx").on(table.windowStart)]
);

/**
 * Security & audit event logs retained for 1 year (indexed on `created_at` and `org_id`).
 */
export const securityLogs = pgTable(
  "security_logs",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    userId: text("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    eventType: text("event_type").notNull(),
    ipAddress: text("ip_address"),
    metadataJson: jsonb("metadata_json").$type<SecurityLogMetadata>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("security_logs_created_at_idx").on(table.createdAt),
    index("security_logs_org_id_idx").on(table.orgId),
  ]
);

/**
 * Prospect view and engagement tracking for shared GEO audit reports.
 */
export const auditViews = pgTable(
  "audit_views",
  {
    id: text("id").primaryKey(),
    auditId: text("audit_id")
      .notNull()
      .references(() => audits.id, { onDelete: "cascade" }),
    orgId: text("org_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    viewerIpHash: text("viewer_ip_hash").notNull(),
    userAgent: text("user_agent"),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    ctaClicked: boolean("cta_clicked").notNull().default(false),
    viewedAt: timestamp("viewed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("audit_views_audit_id_idx").on(table.auditId),
    index("audit_views_audit_ip_viewed_idx").on(
      table.auditId,
      table.viewerIpHash,
      table.viewedAt
    ),
    index("audit_views_org_id_idx").on(table.orgId),
  ]
);

/**
 * Inbound prospect leads captured via embeddable agency audit widgets.
 */
export const widgetLeads = pgTable(
  "widget_leads",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    prospectEmail: text("prospect_email").notNull(),
    prospectName: text("prospect_name"),
    targetUrl: text("target_url").notNull(),
    auditId: text("audit_id")
      .notNull()
      .references(() => audits.id, { onDelete: "cascade" }),
    overallScore: integer("overall_score").notNull(),
    status: text("status").$type<LeadStatus>().notNull().default("new"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("widget_leads_org_id_idx").on(table.orgId),
    index("widget_leads_created_at_idx").on(table.createdAt),
  ]
);

/**
 * Citation-to-Outreach Engine: Multi-tenant citation gap campaigns.
 */
export const citationCampaigns = pgTable(
  "citation_campaigns",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    brandName: text("brand_name").notNull(),
    brandDomain: text("brand_domain").notNull(),
    competitorsJson: jsonb("competitors_json").$type<string[]>().notNull(),
    promptsJson: jsonb("prompts_json").$type<string[]>().notNull(),
    dataMode: text("data_mode")
      .$type<"live" | "simulation">()
      .notNull()
      .default("simulation"),
    brandShareOfVoice: integer("brand_share_of_voice").notNull().default(0),
    competitorShareOfVoice: integer("competitor_share_of_voice")
      .notNull()
      .default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("citation_campaigns_org_id_idx").on(table.organizationId),
    index("citation_campaigns_created_at_idx").on(table.createdAt),
  ]
);

/**
 * Citation-to-Outreach Engine: Individual third-party citation targets and outreach drafts.
 */
export const citationTargets = pgTable(
  "citation_targets",
  {
    id: text("id").primaryKey(),
    campaignId: text("campaign_id")
      .notNull()
      .references(() => citationCampaigns.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    sourceUrl: text("source_url").notNull(),
    sourceDomain: text("source_domain").notNull(),
    sourceType: text("source_type").$type<CitationSourceType>().notNull(),
    citedForCompetitorsJson: jsonb("cited_for_competitors_json")
      .$type<string[]>()
      .notNull(),
    brandMentioned: boolean("brand_mentioned").notNull().default(false),
    promptCount: integer("prompt_count").notNull().default(1),
    impactScore: integer("impact_score").notNull().default(50),
    outreachStatus: text("outreach_status")
      .$type<CitationOutreachStatus>()
      .notNull()
      .default("to_pitch"),
    contactHint: text("contact_hint"),
    pitchSubject: text("pitch_subject").notNull(),
    pitchBody: text("pitch_body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("citation_targets_campaign_id_idx").on(table.campaignId),
    index("citation_targets_org_id_idx").on(table.organizationId),
    index("citation_targets_outreach_status_idx").on(table.outreachStatus),
  ]
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Organization = typeof organizations.$inferSelect;
export type NewOrganization = typeof organizations.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type Account = typeof accounts.$inferSelect;
export type Verification = typeof verifications.$inferSelect;
export type Member = typeof members.$inferSelect;
export type Invitation = typeof invitations.$inferSelect;
export type UsageQuota = typeof usageQuotas.$inferSelect;
export type Audit = typeof audits.$inferSelect;
export type NewAudit = typeof audits.$inferInsert;
export type TeaserRateLimit = typeof teaserRateLimits.$inferSelect;
export type SecurityLog = typeof securityLogs.$inferSelect;
export type AuditView = typeof auditViews.$inferSelect;
export type NewAuditView = typeof auditViews.$inferInsert;
export type WidgetLead = typeof widgetLeads.$inferSelect;
export type NewWidgetLead = typeof widgetLeads.$inferInsert;
export type CitationCampaign = typeof citationCampaigns.$inferSelect;
export type NewCitationCampaign = typeof citationCampaigns.$inferInsert;
export type CitationTarget = typeof citationTargets.$inferSelect;
export type NewCitationTarget = typeof citationTargets.$inferInsert;
