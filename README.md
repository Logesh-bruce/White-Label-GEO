# White-Label GEO (`GEO Audit Studio`)

Production-ready B2B SaaS for **Generative Engine Optimization (GEO)** audits, copy-paste auto-fixes (`/llms.txt`, `robots.txt`, `Organization` + `FAQPage` JSON-LD), AI answer-capsule rewrites, Perplexity Sonar live citation spot-checks, embeddable agency lead-gen widgets, and white-label PDF pitch reports.

## Architecture & Zero-Cost Stack

- **Framework:** Next.js 16 (App Router, TypeScript, Tailwind CSS)
- **Database & ORM:** Neon Postgres (`@neondatabase/serverless` HTTP driver) + Drizzle ORM
- **Auth & Multi-Tenancy:** Better Auth (Email/Password + Organization plugin + DPDP `marketing_consent` tracking)
- **GEO Engine:** SSRF-hardened fetcher (`src/lib/ssrf.ts`), deterministic 100-point `cheerio` auditor (`src/lib/geo-auditor.ts`), dynamic auto-fix generator (`src/lib/autofix.ts`)
- **AI & Citations:** Swappable OpenAI-compatible SDK (`openai`) + Perplexity Sonar API (`src/lib/llm.ts`)
- **Email & Billing:** Resend (`src/lib/email.ts`) + HMAC-SHA256 verified MoR webhook (`/api/webhooks/billing`) for Dodo Payments / Polar
- **Hosting:** Cloudflare Workers / Pages (`wrangler.jsonc` with `nodejs_compat`)

---

## Go-Live Checklist (Neon Postgres + Cloudflare)

### Step 1: Create Neon Postgres Project & Run Drizzle Migrations

1. Create a free project at [neon.tech](https://neon.tech) and copy the **Connection String** (make sure `?sslmode=require` is included).
2. Create your local env file (never commit it):
   ```bash
   cp .env.example .env.local
   ```
3. Set the core variables in `.env.local`:
   - `DATABASE_URL` = your Neon connection string
   - `BETTER_AUTH_SECRET` = output of `openssl rand -hex 32`
   - `BETTER_AUTH_URL` = `http://localhost:3000`
   - `NEXT_PUBLIC_APP_URL` = `http://localhost:3000`
4. Install dependencies & verify migration sync:
   ```bash
   npm install
   npm run db:check
   ```
5. Apply the Drizzle schema/migrations (`drizzle/0000_smiling_thor_girl.sql` and `drizzle/0001_youthful_whizzer.sql`) to Neon Postgres:
   ```bash
   npm run db:migrate
   ```
   *(Alternatively, for a fresh database: `npm run db:push`.)*
6. Confirm in the Neon Console that all 13 tables exist: `users`, `sessions`, `accounts`, `verifications`, `organizations`, `members`, `invitations`, `usage_quotas`, `audits`, `audit_views`, `widget_leads`, `teaser_rate_limits`, `security_logs`.

---

### Step 2: Deploy to Cloudflare & Set Production Secrets

`wrangler.jsonc` is pre-configured with `compatibility_flags: ["nodejs_compat"]` and `next.config.ts` sets `images: { unoptimized: true }`.

1. **Install the Cloudflare adapter** (if not already installed in CI/local):
   ```bash
   npm install -D @opennextjs/cloudflare wrangler
   ```
2. **Authenticate Wrangler:**
   ```bash
   npx wrangler login
   ```
3. **Build the Cloudflare bundle:**
   ```bash
   npx opennextjs-cloudflare build
   ```
4. **Set required production secrets** (replace with your production domain `https://your-domain.com`):
   ```bash
   npx wrangler secret put DATABASE_URL
   npx wrangler secret put BETTER_AUTH_SECRET
   npx wrangler secret put BETTER_AUTH_URL
   npx wrangler secret put NEXT_PUBLIC_APP_URL
   ```
   *(Or add them in **Cloudflare Dashboard → Workers & Pages → Settings → Variables and Secrets**.)*
5. **Deploy:**
   ```bash
   npx opennextjs-cloudflare deploy
   ```

---

### Step 3: Post-Deploy Smoke Checks

After deploying (or starting locally with `npm run build && npm run start`), verify:
1. **Homepage Teaser Scan (`/`):** Enter `https://example.com` and run a live GEO audit — confirm 0 console errors, 0 HTTP 500s, and score + top 3 findings render.
2. **Auth & DPDP Compliance (`/signup` & `/login`):** Verify signup creates a user + default agency workspace in Neon (`organizations` + `members`), and the marketing consent checkbox is unticked by default.
3. **Agency Workspace (`/dashboard`, `/dashboard/leads`, `/dashboard/settings`):** Verify quick scan, quota bars, audit detail tabs, and widget iframe snippet render cleanly.
4. **Embeddable Widget (`/embed/[orgSlug]`):** Test `https://<your-domain>/embed/<your-org-slug>` inside an `<iframe>` or directly in the browser — confirm `X-Frame-Options` does not block `/embed/*` while `/dashboard/*` sends `X-Frame-Options: DENY`.
5. **Public Pitch Report (`/report/[slug]`):** Open a generated pitch report and press `Ctrl+P` / **Print / Save as PDF** to verify the `@media print` A4 layout.

---

### Step 4: Optional Integrations (Wire When Agency Validation Starts)

All optional integrations degrade gracefully without crashing if keys are omitted:

1. **Resend Transactional Emails & Prospect Open Alerts:**
   - Set `RESEND_API_KEY` and a verified `RESEND_FROM_EMAIL` in Cloudflare secrets.
   - Enables instant `"Prospect Alert"` emails when a client opens `/report/[slug]` and lead-capture notifications from `/embed/[orgSlug]`.
2. **AI Answer-Capsule Rewriter (`OPENAI`-compatible):**
   - Set `LLM_BASE_URL` (e.g. `https://api.openai.com/v1`), `LLM_API_KEY`, and `LLM_REWRITE_MODEL` (e.g. `gpt-4o-mini`).
3. **Perplexity Sonar Live Citation Spot-Checks (`SOLO`+ plans):**
   - Set `PERPLEXITY_API_KEY`.
4. **Dodo Payments / Polar MoR Billing Webhooks:**
   - Point your Dodo Payments or Polar webhook to `https://<your-domain>/api/webhooks/billing`.
   - Set `BILLING_PROVIDER` (`dodo` or `polar`) and `BILLING_WEBHOOK_SECRET` in Cloudflare secrets.
   - Include `organizationId` (or `org_id`) in checkout metadata so `subscription.active` / `subscription.updated` / `subscription.canceled` events sync `plan_tier` (`FREE_TEASER`, `SOLO`, `AGENCY`, `AGENCY_PRO`) automatically.

---

## Local Verification Scripts

- TypeScript & Lint: `npm run typecheck && npm run lint`
- Production Build: `npm run build`
- Drizzle Schema Sync Check: `npm run db:check`
- SSRF & Live GEO Auditor: `npx tsx scripts/test-auditor.ts`
- Quota Math & Missing-Key Safety: `npx tsx scripts/test-quotas.ts`
- Live API Smoke Tests (against running server): `npx tsx scripts/test-api.ts`
