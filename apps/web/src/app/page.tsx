"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  LayoutGrid,
  MessageSquare,
  Radar,
  ShieldCheck,
  Store,
  Truck,
  Wrench,
  Zap,
} from "lucide-react";
import { BearingPreloader } from "@/components/three/BearingPreloader";
import { ScrollStage3D } from "@/components/three/ScrollStage3D";
import { useLang } from "@/lib/i18n";
import { Navbar } from "@/components/Navbar";
import { RadarPulseCard } from "@/components/RadarPulseCard";
import { SpotlightCard } from "@/components/SpotlightCard";

export default function HomePage() {
  const { t } = useLang();
  const [scrollPct, setScrollPct] = useState(0);
  const [portalsOpen, setPortalsOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const max = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setScrollPct(Math.min(100, Math.round((window.scrollY / max) * 100)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-black text-zinc-100">
      <BearingPreloader />
      <ScrollStage3D />

      {/* Top Scroll Laser Bar */}
      <div
        className="fixed left-0 top-0 z-50 h-[2px] bg-gradient-to-r from-cyan-400 via-emerald-400 to-white transition-all duration-75"
        style={{ width: `${scrollPct}%` }}
      />

      {/* Right Scroll Telemetry Rail (Desktop) */}
      <div className="pointer-events-none fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-2 font-mono text-[10px] text-zinc-500 xl:flex">
        <span className={scrollPct < 25 ? "font-bold text-cyan-400" : ""}>
          01 · BEARING
        </span>
        <span
          className={
            scrollPct >= 25 && scrollPct < 60 ? "font-bold text-emerald-400" : ""
          }
        >
          02 · 5KM BRIDGE
        </span>
        <span
          className={
            scrollPct >= 60 && scrollPct < 85 ? "font-bold text-cyan-400" : ""
          }
        >
          03 · WORKFLOW
        </span>
        <span className={scrollPct >= 85 ? "font-bold text-white" : ""}>
          04 · PORTALS
        </span>
      </div>

      <Navbar />

      <main className="relative z-10">
        {/* SECTION 1: HERO (3D Exploded Bearing on Right) */}
        <section className="mx-auto flex min-h-[78vh] max-w-6xl items-center px-4 py-10 sm:min-h-[90vh] sm:px-6 sm:py-16">
          <div className="max-w-xl rounded-3xl border border-white/10 bg-black/80 p-5 backdrop-blur-md md:border-none md:bg-transparent md:p-0 md:backdrop-blur-none">
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 font-mono text-[10px] font-semibold text-cyan-300 sm:px-3.5 sm:text-xs">
              <Zap className="h-3.5 w-3.5" />
              {t.hero.badge}
            </span>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:mt-6 sm:text-6xl">
              {t.hero.title1}
              <span className="block text-zinc-400">{t.hero.title2}</span>
              {t.hero.title3}
            </h1>

            <p className="mt-5 text-base leading-relaxed text-zinc-300 sm:text-lg">
              {t.hero.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/supplier/join"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-black shadow-lg shadow-emerald-500/20 transition hover:scale-[1.02] hover:bg-emerald-300"
              >
                <Store className="h-4 w-4" />
                {t.hero.ctaWa}
              </Link>
              <Link
                href="/wa-bridge"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
              >
                <MessageSquare className="h-4 w-4" />
                {t.nav.waBridge}
              </Link>
              <Link
                href="/requests/new"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-zinc-950 px-5 py-3 text-sm font-semibold text-white transition hover:border-cyan-400"
              >
                {t.hero.ctaWeb}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setPortalsOpen((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-5 py-3 text-sm font-semibold text-cyan-200 transition hover:border-cyan-400 hover:bg-cyan-500/20"
                >
                  <LayoutGrid className="h-4 w-4 text-cyan-400" />
                  Portals
                  <ChevronDown className="h-4 w-4 text-cyan-400" />
                </button>
                {portalsOpen && (
                  <div
                    onMouseLeave={() => setPortalsOpen(false)}
                    className="absolute left-0 z-40 mt-2 w-56 rounded-xl border border-white/15 bg-zinc-950/95 p-1.5 shadow-2xl backdrop-blur-md"
                  >
                    {[
                      { href: "/war-room", label: "Live War Room (SSE Radar)" },
                      { href: "/requests/new", label: t.nav.newRequest },
                      { href: "/seller/dashboard", label: t.nav.supplier },
                      { href: "/seller/inventory", label: t.nav.inventory },
                      { href: "/ops/requests", label: t.nav.queue },
                      { href: "/ops/orders", label: t.nav.orders },
                      { href: "/ops/analytics", label: "Analytics" },
                      { href: "/admin/sellers", label: t.nav.sellers },
                    ].map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setPortalsOpen(false)}
                        className="block rounded-lg px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-cyan-500/15 hover:text-cyan-300"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
              <div>
                <div className="font-mono text-xl font-bold text-cyan-400 sm:text-2xl">
                  &lt; 60s
                </div>
                <div className="text-xs text-zinc-400">{t.hero.stat1Label}</div>
              </div>
              <div>
                <div className="font-mono text-xl font-bold text-cyan-400 sm:text-2xl">
                  5 km
                </div>
                <div className="text-xs text-zinc-400">{t.hero.stat2Label}</div>
              </div>
              <div>
                <div className="font-mono text-xl font-bold text-cyan-400 sm:text-2xl">
                  &lt; 4 hrs
                </div>
                <div className="text-xs text-zinc-400">{t.hero.stat3Label}</div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: 5KM BRIDGE + LIVE RADAR WIDGET (3D Tightening Nut & Bolt on Left) */}
        <section className="mx-auto flex min-h-[75vh] max-w-6xl items-center justify-end px-4 py-12 sm:min-h-[85vh] sm:px-6 sm:py-16">
          <div className="w-full max-w-xl space-y-5">
            <div className="rounded-3xl border border-white/10 bg-zinc-950/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-emerald-400">
                <Radar className="h-4 w-4" />
                {t.bridgeSection.tag}
              </div>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-4xl">
                {t.bridgeSection.title}
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-zinc-300 sm:text-base">
                {t.bridgeSection.desc}
              </p>
              <ul className="mt-6 space-y-3 text-sm text-zinc-300">
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-2 w-2 rounded-full bg-cyan-400" />
                  <span>{t.bridgeSection.b1}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-2 w-2 rounded-full bg-cyan-400" />
                  <span>{t.bridgeSection.b2}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-2 w-2 rounded-full bg-cyan-400" />
                  <span>{t.bridgeSection.b3}</span>
                </li>
              </ul>
            </div>

            <RadarPulseCard />
          </div>
        </section>

        {/* SECTION 3: HOW IT WORKS (3D Spur Gear on Right) */}
        <section className="mx-auto flex min-h-[75vh] max-w-6xl items-center px-4 py-12 sm:min-h-[80vh] sm:px-6 sm:py-16">
          <div className="max-w-xl space-y-5">
            <div className="font-mono text-xs font-semibold text-cyan-400">
              {t.workflow.tag}
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
              {t.workflow.title}
            </h2>

            <div className="space-y-4 pt-2">
              {[
                {
                  step: "01",
                  title: t.workflow.s1Title,
                  desc: t.workflow.s1Desc,
                },
                {
                  step: "02",
                  title: t.workflow.s2Title,
                  desc: t.workflow.s2Desc,
                },
                {
                  step: "03",
                  title: t.workflow.s3Title,
                  desc: t.workflow.s3Desc,
                },
              ].map((item) => (
                <SpotlightCard key={item.step} className="bg-zinc-950/90">
                  <div className="font-mono text-xs font-bold text-cyan-400">
                    STEP {item.step}
                  </div>
                  <div className="mt-1 text-base font-bold text-white">
                    {item.title}
                  </div>
                  <div className="mt-1 text-sm text-zinc-400">{item.desc}</div>
                </SpotlightCard>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4: LIVE PORTALS WITH CURSOR SPOTLIGHT */}
        <section className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6">
          <div className="rounded-3xl border border-white/10 bg-zinc-950/95 p-6 backdrop-blur-md sm:p-8">
            <h2 className="text-2xl font-bold text-white">{t.portals.title}</h2>
            <p className="mt-1 text-sm text-zinc-400">{t.portals.subtitle}</p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Link href="/wa-bridge" className="block">
                <SpotlightCard className="h-full border-emerald-400/30 bg-emerald-500/10 hover:border-emerald-400">
                  <MessageSquare className="h-5 w-5 text-emerald-400" />
                  <div className="mt-3 font-bold text-white">
                    {t.nav.waBridge}
                  </div>
                  <div className="mt-1 text-xs text-zinc-300">
                    Simulate Buyer ↔ 5 km Bridge ↔ Seller chats live.
                  </div>
                </SpotlightCard>
              </Link>

              <Link href="/seller/dashboard" className="block">
                <SpotlightCard className="h-full">
                  <Store className="h-5 w-5 text-cyan-400" />
                  <div className="mt-3 font-bold text-white">
                    {t.nav.supplier}
                  </div>
                  <div className="mt-1 text-xs text-zinc-400">
                    See live buyer requests &amp; send your contact in 1 click.
                  </div>
                </SpotlightCard>
              </Link>

              <Link href="/seller/inventory" className="block">
                <SpotlightCard className="h-full">
                  <Wrench className="h-5 w-5 text-cyan-400" />
                  <div className="mt-3 font-bold text-white">
                    {t.nav.inventory}
                  </div>
                  <div className="mt-1 text-xs text-zinc-400">
                    Excel/CSV bulk upload, freshness badges &amp; confirm-all.
                  </div>
                </SpotlightCard>
              </Link>

              <Link href="/ops/requests" className="block">
                <SpotlightCard className="h-full">
                  <Zap className="h-5 w-5 text-cyan-400" />
                  <div className="mt-3 font-bold text-white">{t.nav.queue}</div>
                  <div className="mt-1 text-xs text-zinc-400">
                    Triage breakdowns, run matching engine &amp; build quotes.
                  </div>
                </SpotlightCard>
              </Link>

              <Link href="/ops/orders" className="block">
                <SpotlightCard className="h-full">
                  <Truck className="h-5 w-5 text-cyan-400" />
                  <div className="mt-3 font-bold text-white">
                    {t.nav.orders}
                  </div>
                  <div className="mt-1 text-xs text-zinc-400">
                    Track confirmed orders from packing to delivery.
                  </div>
                </SpotlightCard>
              </Link>

              <Link href="/admin/sellers" className="block">
                <SpotlightCard className="h-full">
                  <ShieldCheck className="h-5 w-5 text-cyan-400" />
                  <div className="mt-3 font-bold text-white">
                    {t.nav.sellers}
                  </div>
                  <div className="mt-1 text-xs text-zinc-400">
                    Verify dealers &amp; quick-add real WhatsApp suppliers.
                  </div>
                </SpotlightCard>
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
