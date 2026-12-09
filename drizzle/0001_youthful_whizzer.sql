CREATE TABLE "audit_views" (
	"id" text PRIMARY KEY NOT NULL,
	"audit_id" text NOT NULL,
	"org_id" text,
	"viewer_ip_hash" text NOT NULL,
	"user_agent" text,
	"duration_seconds" integer DEFAULT 0 NOT NULL,
	"cta_clicked" boolean DEFAULT false NOT NULL,
	"viewed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "widget_leads" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"prospect_email" text NOT NULL,
	"prospect_name" text,
	"target_url" text NOT NULL,
	"audit_id" text NOT NULL,
	"overall_score" integer NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audits" ADD COLUMN "previous_audit_id" text;--> statement-breakpoint
ALTER TABLE "audits" ADD COLUMN "diff_summary_json" jsonb;--> statement-breakpoint
ALTER TABLE "audit_views" ADD CONSTRAINT "audit_views_audit_id_audits_id_fk" FOREIGN KEY ("audit_id") REFERENCES "public"."audits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_views" ADD CONSTRAINT "audit_views_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "widget_leads" ADD CONSTRAINT "widget_leads_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "widget_leads" ADD CONSTRAINT "widget_leads_audit_id_audits_id_fk" FOREIGN KEY ("audit_id") REFERENCES "public"."audits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_views_audit_id_idx" ON "audit_views" USING btree ("audit_id");--> statement-breakpoint
CREATE INDEX "audit_views_audit_ip_viewed_idx" ON "audit_views" USING btree ("audit_id","viewer_ip_hash","viewed_at");--> statement-breakpoint
CREATE INDEX "audit_views_org_id_idx" ON "audit_views" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "widget_leads_org_id_idx" ON "widget_leads" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "widget_leads_created_at_idx" ON "widget_leads" USING btree ("created_at");