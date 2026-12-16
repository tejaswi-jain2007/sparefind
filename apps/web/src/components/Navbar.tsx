"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  LogIn,
  LogOut,
  Menu,
  X,
} from "lucide-react";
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
  const [portalsOpen, setPortalsOpen] = useState(false);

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

  const portalLinks = [
    ...(user ? [{ href: "/requests/new", label: t.nav.newRequest }] : []),
    ...(isSeller ? [{ href: "/seller/dashboard", label: t.nav.supplier }] : []),
    ...(isSeller ? [{ href: "/seller/inventory", label: t.nav.inventory }] : []),
    ...(user ? [{ href: "/ops/requests", label: t.nav.queue }] : []),
    ...(user ? [{ href: "/ops/orders", label: t.nav.orders }] : []),
    ...(isAdmin ? [{ href: "/ops/analytics", label: "Analytics" }] : []),
    ...(isAdmin ? [{ href: "/admin/sellers", label: t.nav.sellers }] : []),
  ];

  const navLink = (href: string, label: string, accent = false) => {
    const active = pathname === href || pathname?.startsWith(`${href}/`);
    return (
      <Link
        href={href}
        onClick={() => setMobileOpen(false)}
        className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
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
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Left: Brand */}
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 font-bold text-white"
          >
            <img
              src="/logo.png"
              alt="SpareFind"
              className="h-8 w-8 rounded-lg bg-white/95 object-contain p-0.5"
            />
            <span className="tracking-tight">SpareFind</span>
          </Link>

          {/* Center & Right Desktop (Single clean row, zero wrap) */}
          <nav className="hidden items-center gap-2 md:flex">
            {navLink("/wa-bridge", t.nav.waBridge, true)}
            {navLink("/wa-login", "WA Login")}

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-cyan-400 hover:text-white"
            >
              <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
              {t.nav.guide}
            </button>

            {portalLinks.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setPortalsOpen((v) => !v)}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-cyan-400 hover:text-white"
                >
                  Portals
                  <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                </button>
                {portalsOpen && (
                  <div
                    onMouseLeave={() => setPortalsOpen(false)}
                    className="absolute right-0 mt-2 w-48 rounded-xl border border-white/15 bg-zinc-950 p-1.5 shadow-2xl"
                  >
                    {portalLinks.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setPortalsOpen(false)}
                        className={`block rounded-lg px-3 py-2 text-xs font-semibold transition ${
                          pathname === item.href
                            ? "bg-cyan-400/15 text-cyan-300"
                            : "text-zinc-300 hover:bg-white/5 hover:text-white"
                        }`}
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            <LangSwitcher />

            {loaded && user ? (
              <div className="ml-1 flex items-center gap-2 border-l border-white/10 pl-2.5">
                <span className="max-w-[130px] truncate text-xs font-semibold text-zinc-200">
                  {user.organization.name}
                </span>
                <button
                  onClick={handleLogout}
                  title={t.nav.logout}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-red-400/50 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{t.nav.logout}</span>
                </button>
              </div>
            ) : loaded ? (
              <Link
                href="/login"
                className="ml-1 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-400 px-3.5 py-1.5 text-xs font-bold text-black hover:bg-cyan-300"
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
            <div className="flex flex-col gap-1.5">
              {navLink("/wa-login", "WA Login (QR)")}
              {portalLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                    pathname === item.href
                      ? "bg-cyan-400/15 text-cyan-300"
                      : "text-zinc-300 hover:bg-white/5"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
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
