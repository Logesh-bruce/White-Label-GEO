CREATE TABLE "citation_campaigns" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"brand_name" text NOT NULL,
	"brand_domain" text NOT NULL,
	"competitors_json" jsonb NOT NULL,
	"prompts_json" jsonb NOT NULL,
	"data_mode" text DEFAULT 'simulation' NOT NULL,
	"brand_share_of_voice" integer DEFAULT 0 NOT NULL,
	"competitor_share_of_voice" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "citation_targets" (
	"id" text PRIMARY KEY NOT NULL,
	"campaign_id" text NOT NULL,
	"organization_id" text NOT NULL,
	"source_url" text NOT NULL,
	"source_domain" text NOT NULL,
	"source_type" text NOT NULL,
	"cited_for_competitors_json" jsonb NOT NULL,
	"brand_mentioned" boolean DEFAULT false NOT NULL,
	"prompt_count" integer DEFAULT 1 NOT NULL,
	"impact_score" integer DEFAULT 50 NOT NULL,
	"outreach_status" text DEFAULT 'to_pitch' NOT NULL,
	"contact_hint" text,
	"pitch_subject" text NOT NULL,
	"pitch_body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "citation_campaigns" ADD CONSTRAINT "citation_campaigns_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "citation_targets" ADD CONSTRAINT "citation_targets_campaign_id_citation_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."citation_campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "citation_targets" ADD CONSTRAINT "citation_targets_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "citation_campaigns_org_id_idx" ON "citation_campaigns" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "citation_campaigns_created_at_idx" ON "citation_campaigns" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "citation_targets_campaign_id_idx" ON "citation_targets" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "citation_targets_org_id_idx" ON "citation_targets" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "citation_targets_outreach_status_idx" ON "citation_targets" USING btree ("outreach_status");