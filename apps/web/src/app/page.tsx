"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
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
import { LangSwitcher } from "@/components/LangSwitcher";
import { GuideModal } from "@/components/GuideModal";

export default function HomePage() {
  const { t } = useLang();
  const [guideOpen, setGuideOpen] = useState(false);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-black text-zinc-100">
      <BearingPreloader />
      <ScrollStage3D />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-zinc-900 bg-black/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-white">
            <img
              src="/logo.png"
              alt="SpareFind"
              className="h-9 w-9 rounded-lg bg-white/95 object-contain p-0.5"
            />
            <span className="tracking-tight">SpareFind</span>
          </Link>

          <nav className="flex flex-wrap items-center gap-2 text-xs font-medium sm:gap-3 sm:text-sm">
            <Link
              href="/wa-bridge"
              className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-emerald-300 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25"
            >
              {t.nav.waBridge}
            </Link>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-zinc-950 px-3 py-1.5 text-zinc-200 hover:border-cyan-400 hover:text-white"
            >
              <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
              {t.nav.guide}
            </button>
            <Link
              href="/seller/dashboard"
              className="hidden text-zinc-300 hover:text-white sm:inline"
            >
              {t.nav.supplier}
            </Link>
            <Link
              href="/ops/requests"
              className="hidden text-zinc-300 hover:text-white sm:inline"
            >
              {t.nav.queue}
            </Link>
            <LangSwitcher />
            <Link
              href="/login"
              className="rounded-lg bg-cyan-400 px-3.5 py-1.5 font-semibold text-black hover:bg-cyan-300"
            >
              {t.nav.login}
            </Link>
          </nav>
        </div>
      </header>

      <main className="relative z-10">
        {/* SECTION 1: HERO (3D Bearing on Right) */}
        <section className="mx-auto flex min-h-[78vh] max-w-6xl items-center px-4 py-12 sm:min-h-[90vh] sm:px-6 sm:py-16">
          <div className="max-w-xl">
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
                href="/wa-bridge"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-black transition hover:bg-emerald-300"
              >
                <MessageSquare className="h-4 w-4" />
                {t.hero.ctaWa}
              </Link>
              <Link
                href="/requests/new"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-zinc-950 px-5 py-3 text-sm font-semibold text-white transition hover:border-cyan-400"
              >
                {t.hero.ctaWeb}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
              <div>
                <div className="font-mono text-2xl font-bold text-cyan-400">
                  &lt; 60s
                </div>
                <div className="text-xs text-zinc-400">{t.hero.stat1Label}</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-cyan-400">
                  5 km
                </div>
                <div className="text-xs text-zinc-400">{t.hero.stat2Label}</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-cyan-400">
                  &lt; 4 hrs
                </div>
                <div className="text-xs text-zinc-400">{t.hero.stat3Label}</div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: 5KM BRIDGE (3D Tightening Nut & Bolt on Left) */}
        <section className="mx-auto flex min-h-[70vh] max-w-6xl items-center justify-end px-4 py-12 sm:min-h-[85vh] sm:px-6 sm:py-16">
          <div className="max-w-xl rounded-3xl border border-white/10 bg-zinc-950/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
            <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-emerald-400">
              <Radar className="h-4 w-4" />
              {t.bridgeSection.tag}
            </div>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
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
        </section>

        {/* SECTION 3: HOW IT WORKS (3D Spur Gear on Right) */}
        <section className="mx-auto flex min-h-[80vh] max-w-6xl items-center px-4 py-16 sm:px-6">
          <div className="max-w-xl space-y-5">
            <div className="font-mono text-xs font-semibold text-cyan-400">
              {t.workflow.tag}
            </div>
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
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
                <div
                  key={item.step}
                  className="rounded-2xl border border-white/10 bg-zinc-950/90 p-5 backdrop-blur-md"
                >
                  <div className="font-mono text-xs font-bold text-cyan-400">
                    STEP {item.step}
                  </div>
                  <div className="mt-1 text-base font-bold text-white">
                    {item.title}
                  </div>
                  <div className="mt-1 text-sm text-zinc-400">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4: LIVE PORTALS */}
        <section className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6">
          <div className="rounded-3xl border border-white/10 bg-zinc-950/95 p-8 backdrop-blur-md">
            <h2 className="text-2xl font-bold text-white">{t.portals.title}</h2>
            <p className="mt-1 text-sm text-zinc-400">{t.portals.subtitle}</p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Link
                href="/wa-bridge"
                className="group rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5 transition hover:border-emerald-400"
              >
                <MessageSquare className="h-5 w-5 text-emerald-400" />
                <div className="mt-3 font-bold text-white">{t.nav.waBridge}</div>
                <div className="mt-1 text-xs text-zinc-300">
                  Pair real WhatsApp via QR or simulate Buyer ↔ Seller chats.
                </div>
              </Link>

              <Link
                href="/seller/dashboard"
                className="group rounded-2xl border border-white/10 bg-black p-5 transition hover:border-cyan-400"
              >
                <Store className="h-5 w-5 text-cyan-400" />
                <div className="mt-3 font-bold text-white">{t.nav.supplier}</div>
                <div className="mt-1 text-xs text-zinc-400">
                  See live buyer requests &amp; send your contact in 1 click.
                </div>
              </Link>

              <Link
                href="/seller/inventory"
                className="group rounded-2xl border border-white/10 bg-black p-5 transition hover:border-cyan-400"
              >
                <Wrench className="h-5 w-5 text-cyan-400" />
                <div className="mt-3 font-bold text-white">{t.nav.inventory}</div>
                <div className="mt-1 text-xs text-zinc-400">
                  Excel/CSV bulk upload, freshness badges &amp; confirm-all.
                </div>
              </Link>

              <Link
                href="/ops/requests"
                className="group rounded-2xl border border-white/10 bg-black p-5 transition hover:border-cyan-400"
              >
                <Zap className="h-5 w-5 text-cyan-400" />
                <div className="mt-3 font-bold text-white">{t.nav.queue}</div>
                <div className="mt-1 text-xs text-zinc-400">
                  Triage breakdowns, run matching engine &amp; build quotes.
                </div>
              </Link>

              <Link
                href="/ops/orders"
                className="group rounded-2xl border border-white/10 bg-black p-5 transition hover:border-cyan-400"
              >
                <Truck className="h-5 w-5 text-cyan-400" />
                <div className="mt-3 font-bold text-white">{t.nav.orders}</div>
                <div className="mt-1 text-xs text-zinc-400">
                  Track confirmed orders from packing to delivery.
                </div>
              </Link>

              <Link
                href="/admin/sellers"
                className="group rounded-2xl border border-white/10 bg-black p-5 transition hover:border-cyan-400"
              >
                <ShieldCheck className="h-5 w-5 text-cyan-400" />
                <div className="mt-3 font-bold text-white">{t.nav.sellers}</div>
                <div className="mt-1 text-xs text-zinc-400">
                  Verify dealers &amp; quick-add real WhatsApp suppliers.
                </div>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
