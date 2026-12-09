# White-Label GEO (`GEO Audit Studio`)

Production-ready B2B SaaS for **Generative Engine Optimization (GEO)** audits, copy-paste auto-fixes (`/llms.txt`, `robots.txt`, `Organization` + `FAQPage` JSON-LD), AI answer-capsule rewrites, Perplexity Sonar live citation spot-checks, and white-label agency PDF pitch reports.

## Architecture & Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript, Tailwind CSS)
- **Database & ORM:** Neon Postgres (`@neondatabase/serverless` HTTP driver) + Drizzle ORM
- **Auth & Multi-Tenancy:** Better Auth (Email/Password + Organization plugin + DPDP `marketing_consent` tracking)
- **GEO Engine:** SSRF-hardened fetcher (`src/lib/ssrf.ts`), deterministic 100-point `cheerio` auditor (`src/lib/geo-auditor.ts`), dynamic auto-fix generator (`src/lib/autofix.ts`)
- **AI & Citations:** Swappable OpenAI-compatible SDK (`openai`) + Perplexity Sonar API (`src/lib/llm.ts`)
- **Email & Billing:** Resend (`src/lib/email.ts`) + HMAC-SHA256 verified MoR webhook (`/api/webhooks/billing`) for Dodo Payments / Polar

---

## 1. Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create `.env.local` from `.env.example`:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in:
   - `DATABASE_URL` — Neon Postgres connection string (`?sslmode=require`)
   - `BETTER_AUTH_SECRET` — Random 32+ byte secret (`openssl rand -hex 32`)
   - `BETTER_AUTH_URL` — `http://localhost:3000` (or your production URL)
   - `NEXT_PUBLIC_APP_URL` — `http://localhost:3000`
   - `NEXT_PUBLIC_APP_NAME` — `GEO Audit Studio`
   - `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_REWRITE_MODEL` — OpenAI-compatible endpoint for answer-capsule rewrites
   - `PERPLEXITY_API_KEY` — Perplexity Sonar key for live citation checks
   - `RESEND_API_KEY`, `RESEND_FROM_EMAIL` — Resend transactional email delivery
   - `BILLING_PROVIDER`, `BILLING_WEBHOOK_SECRET` — Dodo Payments or Polar webhook signing secret

3. **Run development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## 2. Pushing Drizzle Migrations to Neon Postgres

1. Ensure `DATABASE_URL` is set in `.env.local` (or exported in your shell).
2. Generate migrations (already generated in `./drizzle` for the initial schema):
   ```bash
   npx drizzle-kit generate
   ```
3. Push schema or apply migrations to Neon Postgres:
   ```bash
   npx drizzle-kit push
   ```
   *(Or for strict migration history in CI/CD: `npx drizzle-kit migrate`)*

4. Verify tables in Neon Console (`users`, `sessions`, `accounts`, `verifications`, `organizations`, `members`, `invitations`, `usage_quotas`, `audits`, `teaser_rate_limits`, `security_logs`).

---

## 3. Configuring Dodo Payments / Polar Webhooks

1. In your **Dodo Payments** or **Polar** dashboard, create a webhook endpoint pointing to:
   ```text
   https://<your-domain>/api/webhooks/billing
   ```
2. Copy the webhook signing secret into `BILLING_WEBHOOK_SECRET`.
3. `/api/webhooks/billing` verifies the HMAC-SHA256 signature from `x-webhook-signature`, `webhook-signature`, `dodo-signature`, or `polar-signature` headers using Web Crypto (`crypto.subtle`) and constant-time comparison.
4. Include `organizationId` (or `org_id`) in your checkout/subscription metadata so incoming events (`subscription.active`, `subscription.updated`, `subscription.canceled`, etc.) map the organization's `plan_tier` (`FREE_TEASER`, `SOLO`, `AGENCY`, `AGENCY_PRO`) and `subscription_status` automatically.

---

## 4. Deploying to Cloudflare Pages

This codebase avoids Puppeteer/Playwright and uses edge-compatible HTTP drivers (`@neondatabase/serverless`, Web Crypto `crypto.subtle`, `cheerio`).

1. **Install the Cloudflare Next.js adapter** (OpenNext for Cloudflare):
   ```bash
   npm install -D @opennextjs/cloudflare wrangler
   ```
2. **Configure `wrangler.jsonc`:**
   - Set `compatibility_flags: ["nodejs_compat"]` (required for `node:dns/promises` optional SSRF DNS lookup and Node built-ins).
3. **Set Production Secrets in Cloudflare Pages / Workers Dashboard** (never commit `.env`):
   - `DATABASE_URL`
   - `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
   - `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME`
   - `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_REWRITE_MODEL`
   - `PERPLEXITY_API_KEY`
   - `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
   - `BILLING_PROVIDER`, `BILLING_WEBHOOK_SECRET`
4. **Build & Deploy:**
   ```bash
   npx opennextjs-cloudflare build
   npx opennextjs-cloudflare deploy
   ```

---

## 5. Verification Scripts

- TypeScript & Lint: `npx tsc --noEmit && npm run lint`
- Production Build: `npm run build`
- SSRF & Live GEO Auditor: `npx tsx scripts/test-auditor.ts`
- Quota Math & Missing-Key Safety: `npx tsx scripts/test-quotas.ts`
- Live API Smoke Tests (against running server): `npx tsx scripts/test-api.ts`
