"use client";

import { useEffect, useState } from "react";
import { Radio } from "lucide-react";

const LIVE_FEED = [
  { id: "SF-2026-0006", part: "SKF 6205-2RS", dist: "0.55 km", status: "CONFIRMED" },
  { id: "SF-2026-0005", part: "OMRON E2E-X5ME1", dist: "1.80 km", status: "DISPATCHED" },
  { id: "SF-2026-0004", part: "GATES B-52 Belt", dist: "3.20 km", status: "MATCHED" },
];

export function RadarPulseCard() {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setActiveIdx((i) => (i + 1) % LIVE_FEED.length);
    }, 2600);
    return () => clearInterval(t);
  }, []);

  const current = LIVE_FEED[activeIdx];

  return (
    <div className="rounded-3xl border border-white/10 bg-zinc-950/90 p-5 shadow-2xl backdrop-blur-md sm:p-6">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2 font-mono text-[11px] font-bold text-emerald-400">
          <Radio className="h-3.5 w-3.5 animate-pulse" />
          5 KM LIVE RADAR SWEEP
        </span>
        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
          ACTIVE
        </span>
      </div>

      {/* Animated Concentric Radar */}
      <div className="relative mx-auto my-5 flex h-44 w-44 items-center justify-center">
        <div className="absolute inset-0 rounded-full border border-emerald-500/20" />
        <div className="absolute inset-6 rounded-full border border-emerald-500/30" />
        <div className="absolute inset-12 rounded-full border border-cyan-400/40" />
        <div className="absolute inset-0 animate-ping rounded-full border border-emerald-400/25 [animation-duration:2.6s]" />

        {/* Rotating sweep arm */}
        <div
          className="absolute inset-0 animate-spin rounded-full [animation-duration:5s]"
          style={{
            background:
              "conic-gradient(from 0deg, rgba(16,185,129,0.28) 0deg, transparent 70deg)",
          }}
        />

        {/* Center Factory Node */}
        <div className="relative z-10 flex h-4 w-4 items-center justify-center rounded-full bg-white shadow-lg shadow-white/50">
          <div className="h-2 w-2 rounded-full bg-black" />
        </div>

        {/* Dealer Blips */}
        <div
          className="absolute right-7 top-8 h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400 shadow-lg shadow-emerald-400"
          title="Dealer 0.55 km"
        />
        <div
          className="absolute bottom-9 left-8 h-2.5 w-2.5 animate-pulse rounded-full bg-cyan-400 shadow-lg shadow-cyan-400 [animation-delay:0.8s]"
          title="Dealer 1.8 km"
        />
        <div
          className="absolute left-10 top-10 h-2 w-2 animate-pulse rounded-full bg-emerald-300 [animation-delay:1.4s]"
          title="Dealer 3.2 km"
        />
      </div>

      {/* Rotating Live Ticker */}
      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black px-3.5 py-2.5 font-mono text-xs">
        <div>
          <div className="font-bold text-white">{current.part}</div>
          <div className="text-[10px] text-zinc-400">
            {current.id} · {current.dist}
          </div>
        </div>
        <span className="rounded-md bg-cyan-400/15 px-2 py-1 text-[10px] font-bold text-cyan-300">
          {current.status}
        </span>
      </div>
    </div>
  );
}
