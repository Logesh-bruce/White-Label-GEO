import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      <Navbar />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to GEO Audit Studio</span>
        </Link>

        <article className="mt-6 space-y-6 rounded-xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
          <header className="border-b border-slate-800 pb-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
              Data Protection &amp; Privacy Notice
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white">
              Privacy Notice (India DPDP Act Aligned)
            </h1>
            <p className="mt-2 text-xs text-slate-400">
              Plain-language notice explaining what personal data we collect, why we process it,
              and your rights under the Digital Personal Data Protection Act (India DPDP).
            </p>
          </header>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">1. Data We Collect</h2>
            <p className="text-sm leading-relaxed text-slate-300">
              When you create an account, we collect your name, work email address, and encrypted
              authentication credentials. When you run website audits, we store the public URLs you
              submit, technical crawl findings, and generated auto-fix artifacts within your
              organization workspace. For security and abuse prevention, we also record IP addresses
              and event timestamps in security logs (and a salted SHA-256 hash of IP addresses for
              anonymous teaser rate limiting).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">2. Purpose Limitation</h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Your personal data is processed strictly to authenticate your workspace, enforce plan
              quotas, execute requested website audits, and maintain platform security. We do not
              sell personal data or use your private workspace audits for third-party advertising.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">
              3. Marketing Consent (Explicit Opt-In)
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Product update and research emails are strictly optional. Our signup form keeps the
              marketing consent checkbox unticked by default. You may use the full platform without
              opting in, and you can withdraw consent at any time.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">4. Retention</h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Security and audit event logs are retained for 1 year to support incident
              investigation and compliance auditing, after which they are scheduled for deletion.
              Account and workspace records remain active until you request deletion.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">5. Your Rights &amp; Contact</h2>
            <p className="text-sm leading-relaxed text-slate-300">
              You have the right to access, correct, or request erasure of your personal data, and
              to withdraw marketing consent. For privacy requests or grievances, contact our Data
              Protection Officer at{" "}
              <a
                href="mailto:privacy@geoauditstudio.com"
                className="font-medium text-indigo-400 underline underline-offset-2 hover:text-indigo-300"
              >
                privacy@geoauditstudio.com
              </a>
              .
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
