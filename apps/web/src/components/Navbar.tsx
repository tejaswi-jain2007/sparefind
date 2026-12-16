"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, LogIn, LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { LangSwitcher } from "@/components/LangSwitcher";
import { GuideModal } from "@/components/GuideModal";

interface MeUser {
  id: string;
  name: string;
  phone: string;
  role: string;
  organization: {
    id: string;
    name: string;
    type: string;
    verified: boolean;
  };
}

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useLang();
  const [user, setUser] = useState<MeUser | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) setUser(data.user);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setMobileOpen(false);
    router.push("/login");
    router.refresh();
  }

  const isAdmin =
    user && ["ADMIN", "SUPER_ADMIN", "OPS", "SALES"].includes(user.role);
  const isSeller =
    user &&
    ["DEALER", "REPAIR_SHOP", "FACTORY"].includes(user.organization.type);

  const navLink = (href: string, label: string, accent = false) => {
    const active = pathname === href || pathname?.startsWith(`${href}/`);
    return (
      <Link
        href={href}
        onClick={() => setMobileOpen(false)}
        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
          accent
            ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25"
            : active
            ? "bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-400/30"
            : "text-zinc-300 hover:bg-white/5 hover:text-white"
        }`}
      >
        {label}
      </Link>
    );
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-white">
            <img
              src="/logo.png"
              alt="SpareFind"
              className="h-8 w-8 rounded-lg bg-white/95 object-contain p-0.5 sm:h-9 sm:w-9"
            />
            <span className="tracking-tight">SpareFind</span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden flex-wrap items-center gap-1.5 md:flex lg:gap-2">
            {navLink("/wa-bridge", t.nav.waBridge, true)}
            {navLink("/wa-login", "WA Login")}

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 hover:border-cyan-400 hover:text-white sm:text-sm"
            >
              <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
              {t.nav.guide}
            </button>

            {user && navLink("/requests/new", t.nav.newRequest)}
            {isSeller && navLink("/seller/dashboard", t.nav.supplier)}
            {isSeller && navLink("/seller/inventory", t.nav.inventory)}
            {user && navLink("/ops/requests", t.nav.queue)}
            {user && navLink("/ops/orders", t.nav.orders)}
            {isAdmin && navLink("/ops/analytics", "Analytics")}
            {isAdmin && (
              <Link
                href="/admin/sellers"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  pathname === "/admin/sellers"
                    ? "bg-cyan-400/15 text-cyan-300 ring-1 ring-cyan-400/30"
                    : "text-zinc-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
                {t.nav.sellers}
              </Link>
            )}

            <LangSwitcher />

            {loaded && user ? (
              <div className="ml-1 flex items-center gap-2 border-l border-white/10 pl-3">
                <div className="hidden text-right lg:block">
                  <div className="text-xs font-semibold text-white">
                    {user.organization.name}
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {user.name} · {user.role}
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/5 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{t.nav.logout}</span>
                </button>
              </div>
            ) : loaded ? (
              <Link
                href="/login"
                className="ml-1 flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-cyan-300 sm:text-sm"
              >
                <LogIn className="h-3.5 w-3.5" />
                {t.nav.login}
              </Link>
            ) : null}
          </nav>

          {/* Mobile Controls (< md) */}
          <div className="flex items-center gap-2 md:hidden">
            {navLink("/wa-bridge", t.nav.waBridge, true)}
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="rounded-lg border border-white/15 bg-zinc-950 p-2 text-cyan-400"
              aria-label="Guide"
            >
              <BookOpen className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="rounded-lg border border-white/15 bg-zinc-950 p-2 text-zinc-200"
              aria-label="Menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="border-t border-white/10 bg-zinc-950/95 px-4 py-4 md:hidden">
            <div className="flex flex-col gap-2">
              {navLink("/wa-login", "WA Login (QR)")}
              {user && navLink("/requests/new", t.nav.newRequest)}
              {isSeller && navLink("/seller/dashboard", t.nav.supplier)}
              {isSeller && navLink("/seller/inventory", t.nav.inventory)}
              {user && navLink("/ops/requests", t.nav.queue)}
              {user && navLink("/ops/orders", t.nav.orders)}
              {isAdmin && navLink("/ops/analytics", "Analytics")}
              {isAdmin && navLink("/admin/sellers", t.nav.sellers)}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
              <LangSwitcher />
              {loaded && user ? (
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-zinc-200"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t.nav.logout}
                </button>
              ) : loaded ? (
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-1.5 text-xs font-bold text-black"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {t.nav.login}
                </Link>
              ) : null}
            </div>
          </div>
        )}
      </header>

      <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </>
  );
}
