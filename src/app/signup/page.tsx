"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Radar } from "lucide-react";
import { signUp } from "@/lib/auth-client";
import { Navbar } from "@/components/Navbar";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const payload = {
        name: name.trim(),
        email: email.trim(),
        password,
        marketingConsent,
      };
      const res = await signUp.email(
        payload as Parameters<typeof signUp.email>[0]
      );

      if (res.error) {
        setError(res.error.message || "Unable to create account.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Unable to create account. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF1EA] text-[#111111]">
      <Navbar />

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-xl border-2 border-[#111111] bg-[#FFFFFF] p-6 shadow-[4px_4px_0px_#111111] sm:p-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#111111] text-[#FBF1EA]">
              <Radar className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-lg font-bold text-[#111111]">
                Create your GEO workspace
              </h1>
              <p className="text-xs text-[#52525B]">
                Includes 3 free monthly audits, auto-fix artifacts &amp; shareable
                reports.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="name"
                className="block text-xs font-bold uppercase tracking-wider text-[#111111]"
              >
                Full Name
              </label>
              <input
                id="name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Mehta"
                className="mt-1.5 h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8]/50 px-3 text-sm text-[#111111] placeholder:text-[#52525B]/60 focus:border-[#A8382B] focus:bg-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#A8382B]"
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-bold uppercase tracking-wider text-[#111111]"
              >
                Work Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@agency.com"
                className="mt-1.5 h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8]/50 px-3 text-sm text-[#111111] placeholder:text-[#52525B]/60 focus:border-[#A8382B] focus:bg-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#A8382B]"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-bold uppercase tracking-wider text-[#111111]"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1.5 h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8]/50 px-3 text-sm text-[#111111] placeholder:text-[#52525B]/60 focus:border-[#A8382B] focus:bg-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#A8382B]"
              />
            </div>

            {/* India DPDP-compliant explicit opt-in (unticked by default) */}
            <div className="rounded-md border border-[#111111] bg-[#FAF0E8] p-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  id="marketingConsent"
                  type="checkbox"
                  checked={marketingConsent}
                  onChange={(e) => setMarketingConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#111111] bg-[#FFFFFF] accent-[#A8382B]"
                />
                <span className="text-xs leading-relaxed text-[#111111]">
                  I optionally consent to receive product updates and GEO research
                  emails from GEO Audit Studio. (Optional — you can withdraw
                  consent anytime.)
                </span>
              </label>
            </div>

            <p className="text-xs leading-relaxed text-[#52525B]">
              By creating an account, you acknowledge our{" "}
              <Link
                href="/privacy"
                className="font-semibold text-[#A8382B] underline underline-offset-2 hover:text-[#8F2E23]"
              >
                Privacy Notice
              </Link>{" "}
              (India DPDP Act compliant).
            </p>

            {error && (
              <div className="rounded-md border border-rose-700 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-[#111111] bg-[#A8382B] px-4 text-sm font-semibold text-white hover:bg-[#8F2E23] disabled:cursor-not-allowed disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {loading ? "Creating workspace..." : "Create Free Workspace"}
              </span>
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#52525B]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#A8382B] underline underline-offset-2 hover:text-[#8F2E23]"
            >
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
