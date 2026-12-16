"use client";

import { BookOpen, X } from "lucide-react";
import { useLang } from "@/lib/i18n";

export function GuideModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useLang();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/15 bg-zinc-950 p-6 text-zinc-100 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-400">
              <BookOpen className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-white">{t.guide.title}</h2>
              <p className="text-xs text-zinc-400">{t.guide.subtitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4">
            <h3 className="text-sm font-bold text-emerald-300">
              {t.guide.buyerTitle}
            </h3>
            <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-zinc-300">
              {t.guide.buyerSteps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-4">
            <h3 className="text-sm font-bold text-cyan-300">
              {t.guide.dealerTitle}
            </h3>
            <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-zinc-300">
              {t.guide.dealerSteps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black p-4">
            <div className="text-xs font-bold text-white">
              {t.guide.demoTitle}
            </div>
            <div className="mt-2 grid gap-2 text-xs text-zinc-400 sm:grid-cols-3">
              <div className="rounded-lg border border-white/10 p-2">
                <div className="font-semibold text-zinc-200">Ops Admin</div>
                <code>9822000001</code>
              </div>
              <div className="rounded-lg border border-white/10 p-2">
                <div className="font-semibold text-zinc-200">Dealer</div>
                <code>9822002001</code>
              </div>
              <div className="rounded-lg border border-white/10 p-2">
                <div className="font-semibold text-zinc-200">Factory Buyer</div>
                <code>9822001001</code>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-xl bg-white px-5 py-2 text-xs font-bold text-black hover:bg-zinc-200"
          >
            {t.guide.close}
          </button>
        </div>
      </div>
    </div>
  );
}
