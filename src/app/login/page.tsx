"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Radar } from "lucide-react";
import { signIn } from "@/lib/auth-client";
import { Navbar } from "@/components/Navbar";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await signIn.email({
        email: email.trim(),
        password,
      });

      if (res.error) {
        setError(res.error.message || "Invalid email or password.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Unable to sign in. Please try again.");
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
                Sign in to your workspace
              </h1>
              <p className="text-xs text-[#52525B]">
                Access your GEO audits, auto-fixes, and white-label reports.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
                placeholder="you@agency.com"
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
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 h-10 w-full rounded-md border border-[#111111] bg-[#FAF0E8]/50 px-3 text-sm text-[#111111] placeholder:text-[#52525B]/60 focus:border-[#A8382B] focus:bg-[#FFFFFF] focus:outline-none focus:ring-1 focus:ring-[#A8382B]"
              />
            </div>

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
              <span>{loading ? "Signing in..." : "Sign in"}</span>
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#52525B]">
            Don&apos;t have a workspace?{" "}
            <Link
              href="/signup"
              className="font-semibold text-[#A8382B] underline underline-offset-2 hover:text-[#8F2E23]"
            >
              Create one free
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
