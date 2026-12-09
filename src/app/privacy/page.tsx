import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FBF1EA] text-[#111111]">
      <Navbar />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52525B] hover:text-[#111111] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to GEO Audit Studio</span>
        </Link>

        <article className="mt-6 space-y-6 rounded-xl border-2 border-[#111111] bg-[#FFFFFF] p-6 shadow-[4px_4px_0px_#111111] sm:p-8">
          <header className="border-b border-[#111111]/20 pb-5">
            <p className="inline-block -rotate-1 rounded bg-[#F7B928] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111]">
              Data Protection &amp; Privacy Notice
            </p>
            <h1 className="font-display mt-2.5 text-3xl font-extrabold uppercase tracking-tight text-[#111111]">
              Privacy Notice (India DPDP Act Aligned)
            </h1>
            <p className="mt-2 text-xs text-[#52525B]">
              Plain-language notice explaining what personal data we collect, why
              we process it, and your rights under the Digital Personal Data
              Protection Act (India DPDP).
            </p>
          </header>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#111111]">
              1. Data We Collect
            </h2>
            <p className="text-sm leading-relaxed text-[#52525B]">
              When you create an account, we collect your name, work email
              address, and encrypted authentication credentials. When you run
              website audits, we store the public URLs you submit, technical
              crawl findings, and generated auto-fix artifacts within your
              organization workspace. For security and abuse prevention, we also
              record IP addresses and event timestamps in security logs (and a
              salted SHA-256 hash of IP addresses for anonymous teaser rate
              limiting).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#111111]">
              2. Purpose Limitation
            </h2>
            <p className="text-sm leading-relaxed text-[#52525B]">
              Your personal data is processed strictly to authenticate your
              workspace, enforce plan quotas, execute requested website audits,
              and maintain platform security. We do not sell personal data or
              use your private workspace audits for third-party advertising.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#111111]">
              3. Marketing Consent (Explicit Opt-In)
            </h2>
            <p className="text-sm leading-relaxed text-[#52525B]">
              Product update and research emails are strictly optional. Our
              signup form keeps the marketing consent checkbox unticked by
              default. You may use the full platform without opting in, and you
              can withdraw consent at any time.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#111111]">
              4. Retention
            </h2>
            <p className="text-sm leading-relaxed text-[#52525B]">
              Security and audit event logs are retained for 1 year to support
              incident investigation and compliance auditing, after which they
              are scheduled for deletion. Account and workspace records remain
              active until you request deletion.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#111111]">
              5. Your Rights &amp; Contact
            </h2>
            <p className="text-sm leading-relaxed text-[#52525B]">
              You have the right to access, correct, or request erasure of your
              personal data, and to withdraw marketing consent. For privacy
              requests or grievances, contact our Data Protection Officer at{" "}
              <a
                href="mailto:privacy@geoauditstudio.com"
                className="font-semibold text-[#A8382B] underline underline-offset-2 hover:text-[#8F2E23]"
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
