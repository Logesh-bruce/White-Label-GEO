"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Crosshair,
  LayoutDashboard,
  LogOut,
  Menu,
  Quote,
  Radar,
  Settings,
  Users,
  X,
} from "lucide-react";
import { signOut, useSession } from "@/lib/auth-client";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    setMobileOpen(false);
    await signOut();
    router.push("/login");
    router.refresh();
  };

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  const navLinkClass = (href: string) =>
    `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
      isActive(href)
        ? "bg-[#111111] text-[#FBF1EA]"
        : "text-[#52525B] hover:bg-[#FAF0E8] hover:text-[#111111]"
    }`;

  const mobileNavLinkClass = (href: string) =>
    `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      isActive(href)
        ? "bg-[#111111] text-[#FBF1EA]"
        : "text-[#111111] hover:bg-[#FAF0E8]"
    }`;

  return (
    <header className="no-print sticky top-0 z-40 border-b-2 border-[#111111] bg-[#FBF1EA]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 text-sm font-bold tracking-tight text-[#111111]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#111111] text-[#FBF1EA]">
              <Radar className="h-4 w-4" />
            </span>
            <span>GEO Audit Studio</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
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
                  href="/dashboard/citations"
                  className={navLinkClass("/dashboard/citations")}
                >
                  <Quote className="h-3.5 w-3.5" />
                  Citations &amp; Outreach
                </Link>
                <Link
                  href="/dashboard/prospecting"
                  className={navLinkClass("/dashboard/prospecting")}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  Prospecting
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
          <div className="hidden md:flex items-center gap-2">
            {isPending ? (
              <div className="h-8 w-24 animate-pulse rounded-md bg-[#111111]/10" />
            ) : session?.user ? (
              <>
                <span className="hidden lg:inline-block max-w-[180px] truncate mr-1 text-xs font-mono text-[#52525B]">
                  {session.user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#111111] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#FAF0E8] transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-md px-3 py-1.5 text-sm font-medium text-[#111111] hover:bg-[#FAF0E8] transition-colors"
                >
                  Log in
                </Link>
                <Link
                  href="/signup"
                  className="rounded-md border border-[#111111] bg-[#A8382B] px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-[#8F2E23] transition-colors"
                >
                  Start Free
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
            className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-md border border-[#111111] bg-[#FFFFFF] text-[#111111] hover:bg-[#FAF0E8] transition-colors cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#111111] bg-[#FBF1EA] px-4 py-3">
          <nav className="flex flex-col gap-1">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className={mobileNavLinkClass("/")}
            >
              Scanner
            </Link>
            <Link
              href="/tools"
              onClick={() => setMobileOpen(false)}
              className={mobileNavLinkClass("/tools")}
            >
              Free Tools
            </Link>

            {session?.user && (
              <>
                <div className="my-1.5 border-t border-[#111111]/20" />
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className={mobileNavLinkClass("/dashboard")}
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Link>
                <Link
                  href="/dashboard/citations"
                  onClick={() => setMobileOpen(false)}
                  className={mobileNavLinkClass("/dashboard/citations")}
                >
                  <Quote className="h-4 w-4" />
                  Citations &amp; Outreach
                </Link>
                <Link
                  href="/dashboard/prospecting"
                  onClick={() => setMobileOpen(false)}
                  className={mobileNavLinkClass("/dashboard/prospecting")}
                >
                  <Crosshair className="h-4 w-4" />
                  Prospecting
                </Link>
                <Link
                  href="/dashboard/leads"
                  onClick={() => setMobileOpen(false)}
                  className={mobileNavLinkClass("/dashboard/leads")}
                >
                  <Users className="h-4 w-4" />
                  Leads &amp; Widget
                </Link>
                <Link
                  href="/dashboard/settings"
                  onClick={() => setMobileOpen(false)}
                  className={mobileNavLinkClass("/dashboard/settings")}
                >
                  <Settings className="h-4 w-4" />
                  Branding &amp; Plan
                </Link>
              </>
            )}
          </nav>

          <div className="mt-3 border-t border-[#111111]/20 pt-3">
            {isPending ? (
              <div className="h-9 w-full animate-pulse rounded-md bg-[#111111]/10" />
            ) : session?.user ? (
              <div className="flex items-center justify-between gap-3">
                <span className="truncate text-xs font-mono text-[#52525B]">
                  {session.user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#111111] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#FAF0E8] transition-colors cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center rounded-md border border-[#111111] bg-[#FFFFFF] px-3 py-2 text-sm font-semibold text-[#111111] hover:bg-[#FAF0E8] transition-colors"
                >
                  Log in
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center rounded-md border border-[#111111] bg-[#A8382B] px-3 py-2 text-sm font-semibold text-white hover:bg-[#8F2E23] transition-colors"
                >
                  Start Free
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
