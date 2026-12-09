"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Radar, Settings, LayoutDashboard, Users } from "lucide-react";
import { signOut, useSession } from "@/lib/auth-client";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = useSession();

  const handleSignOut = async () => {
    await signOut();
    router.push("/login");
    router.refresh();
  };

  const navLinkClass = (href: string) => {
    const active =
      href === "/"
        ? pathname === "/"
        : pathname === href || pathname.startsWith(`${href}/`);
    return `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
      active
        ? "bg-slate-800 text-white"
        : "text-slate-400 hover:text-slate-100 hover:bg-slate-900"
    }`;
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight text-white"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-600 text-white">
              <Radar className="h-4 w-4" />
            </span>
            <span>GEO Audit Studio</span>
          </Link>

          <nav className="hidden sm:flex items-center gap-1">
            <Link href="/" className={navLinkClass("/")}>
              Scanner
            </Link>
            <Link href="/tools" className={navLinkClass("/tools")}>
              Free Tools
            </Link>
            {session?.user && (
              <>
                <Link href="/dashboard" className={navLinkClass("/dashboard")}>
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  Dashboard
                </Link>
                <Link
                  href="/dashboard/leads"
                  className={navLinkClass("/dashboard/leads")}
                >
                  <Users className="h-3.5 w-3.5" />
                  Leads &amp; Widget
                </Link>
                <Link
                  href="/dashboard/settings"
                  className={navLinkClass("/dashboard/settings")}
                >
                  <Settings className="h-3.5 w-3.5" />
                  Branding &amp; Plan
                </Link>
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {isPending ? (
            <div className="h-8 w-24 animate-pulse rounded-md bg-slate-800/60" />
          ) : session?.user ? (
            <>
              <span className="hidden md:inline-block text-xs text-slate-400 mr-1 max-w-[180px] truncate">
                {session.user.email}
              </span>
              <Link
                href="/dashboard"
                className="sm:hidden inline-flex items-center px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-200 bg-slate-800"
              >
                Dashboard
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-700 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-300 hover:text-white transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="rounded-md bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors"
              >
                Start Free
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
