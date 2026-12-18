"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MessageSquare,
  Radio,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";

interface WarRoomMatch {
  id: string;
  status: string;
  confidence: number;
  distanceKm: number;
  sellerName: string;
  sellerPhone: string;
  verified: boolean;
  availableQty: number;
  unitPrice: number | null;
}

interface WarRoomRequest {
  id: string;
  requestNumber: string;
  machineName: string;
  urgency: "BREAKDOWN" | "TODAY" | "THIS_WEEK";
  status: string;
  deliveryAddress: string;
  createdAt: string;
  buyerOrg: {
    id: string;
    name: string;
    address: string;
  };
  items: Array<{
    id: string;
    rawPartNumber: string;
    description: string;
    quantity: number;
    matches: WarRoomMatch[];
  }>;
  quotesCount: number;
}

interface WarRoomSnapshot {
  timestamp: string;
  supplierCount: number;
  activeRequests: WarRoomRequest[];
  recentSms: Array<{
    id: string;
    to: string;
    message: string;
    status: string;
    createdAt: string;
  }>;
}

export default function WarRoomPage() {
  const [snapshot, setSnapshot] = useState<WarRoomSnapshot | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [downtimeRatePerHr, setDowntimeRatePerHr] = useState(45000);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const es = new EventSource("/api/war-room/stream");
    es.addEventListener("snapshot", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as WarRoomSnapshot;
        setSnapshot(data);
        setConnected(true);
        setSelectedId((prev) => prev ?? data.activeRequests[0]?.id ?? null);
      } catch {
        // ignore parse error
      }
    });
    es.onerror = () => {
      setConnected(false);
    };
    return () => es.close();
  }, []);

  const activeRequest = useMemo(() => {
    if (!snapshot?.activeRequests.length) return null;
    return (
      snapshot.activeRequests.find((r) => r.id === selectedId) ??
      snapshot.activeRequests[0]
    );
  }, [snapshot, selectedId]);

  const allMatches = useMemo(() => {
    if (!activeRequest) return [];
    return activeRequest.items.flatMap((it) => it.matches);
  }, [activeRequest]);

  const elapsedMinutes = activeRequest
    ? Math.max(
        1,
        (nowMs - new Date(activeRequest.createdAt).getTime()) / 60000
      )
    : 0;
  const liveLossInr = Math.round((downtimeRatePerHr / 60) * elapsedMinutes);
  // Assuming traditional sourcing takes ~6 hours (360 min) vs hyperlocal ~20 min
  const estimatedSavedInr =
    allMatches.length > 0 ? Math.round(downtimeRatePerHr * 5.5) : 0;

  return (
    <div className="min-h-screen bg-transparent text-slate-100">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        {/* Top Command Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-500/30 bg-zinc-950/90 p-5 shadow-lg">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-300">
                <Radio className="h-3.5 w-3.5 animate-pulse text-red-400" />
                LINE-DOWN WAR ROOM
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  connected
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    connected ? "bg-emerald-400 animate-ping" : "bg-amber-400"
                  }`}
                />
                {connected ? "SSE LIVE STREAM" : "CONNECTING..."}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold text-white">
              Hyperlocal Emergency Dispatch Radar
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Real-time 5 km → 25 km supplier ping status, live downtime loss ticker, and WhatsApp/SMS broadcast feed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border border-white/10 bg-zinc-900/90 px-4 py-2 text-right">
              <div className="text-[11px] text-slate-400">
                Verified Zone Suppliers
              </div>
              <div className="text-xl font-bold text-cyan-300">
                {snapshot?.supplierCount ?? "—"}
              </div>
            </div>
            <Link
              href="/requests/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-400"
            >
              <Zap className="h-4 w-4" />
              Trigger New SOS
            </Link>
          </div>
        </div>

        {/* Downtime Cost Ticker + Active Request Selector */}
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-red-500/25 bg-zinc-950/90 p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-semibold text-red-300">
                <AlertTriangle className="h-4 w-4" />
                Live Downtime Loss Ticker
              </span>
              <select
                value={downtimeRatePerHr}
                onChange={(e) => setDowntimeRatePerHr(Number(e.target.value))}
                className="rounded border border-white/15 bg-zinc-900 px-2 py-0.5 text-[11px] text-slate-200"
              >
                <option value={15000}>₹15,000 / hr (Small CNC)</option>
                <option value={45000}>₹45,000 / hr (MIDC Line)</option>
                <option value={120000}>₹1,20,000 / hr (Press/Plant)</option>
              </select>
            </div>
            <div className="mt-3 font-mono text-3xl font-bold text-red-400">
              ₹{liveLossInr.toLocaleString("en-IN")}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Bleeding at ₹{Math.round(downtimeRatePerHr / 60).toLocaleString("en-IN")}/min
              {activeRequest
                ? ` · ${Math.floor(elapsedMinutes)}m since ${activeRequest.requestNumber}`
                : ""}
            </p>
            {estimatedSavedInr > 0 && (
              <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                Est.{" "}
                <span className="font-bold">
                  ₹{estimatedSavedInr.toLocaleString("en-IN")}
                </span>{" "}
                saved vs. next-day regional shipping
              </div>
            )}
          </div>

          <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-zinc-950/90 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Activity className="h-4 w-4 text-cyan-400" />
                Active Breakdown Queue ({snapshot?.activeRequests.length ?? 0})
              </h2>
              <Link
                href="/ops/requests"
                className="text-xs text-cyan-300 hover:underline"
              >
                Open Full Queue →
              </Link>
            </div>

            {!snapshot || snapshot.activeRequests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-slate-400">
                No active breakdown requests right now. Click{" "}
                <span className="text-red-300 font-semibold">Trigger New SOS</span>{" "}
                or send a WhatsApp message to watch the radar light up!
              </div>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 max-h-44 overflow-y-auto pr-1">
                {snapshot.activeRequests.map((req) => {
                  const isSelected = activeRequest?.id === req.id;
                  const matchCount = req.items.reduce(
                    (acc, it) => acc + it.matches.length,
                    0
                  );
                  return (
                    <button
                      key={req.id}
                      type="button"
                      onClick={() => setSelectedId(req.id)}
                      className={`text-left rounded-xl border p-3 transition ${
                        isSelected
                          ? "border-cyan-400 bg-cyan-500/10"
                          : "border-white/10 bg-zinc-900/70 hover:border-white/25"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-white">
                          {req.requestNumber}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            req.urgency === "BREAKDOWN"
                              ? "bg-red-500/20 text-red-300"
                              : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {req.urgency}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-200 truncate">
                        {req.machineName} ·{" "}
                        {req.items.map((i) => i.rawPartNumber).join(", ")}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                        <span>{req.status}</span>
                        <span className="text-cyan-300">
                          {matchCount} supplier{matchCount === 1 ? "" : "s"} pinged
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Expanding Sonar Radar + Live Supplier Responses */}
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3 rounded-2xl border border-white/10 bg-zinc-950/90 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-white">
                5 km → 25 km Expanding Sonar Radar
              </h2>
              {activeRequest && (
                <span className="text-xs text-slate-400">
                  Target: <span className="text-cyan-300">{activeRequest.buyerOrg.name}</span>
                </span>
              )}
            </div>

            <div className="relative flex items-center justify-center rounded-xl border border-white/10 bg-zinc-900/60 py-6 overflow-hidden">
              <svg
                viewBox="0 0 400 320"
                className="w-full max-w-md h-72"
                aria-label="Hyperlocal supplier sonar radar"
              >
                {/* Concentric radius rings */}
                <circle
                  cx="200"
                  cy="160"
                  r="135"
                  fill="none"
                  stroke="rgba(34,211,238,0.15)"
                  strokeDasharray="4 4"
                />
                <circle
                  cx="200"
                  cy="160"
                  r="90"
                  fill="none"
                  stroke="rgba(34,211,238,0.28)"
                  strokeDasharray="4 4"
                />
                <circle
                  cx="200"
                  cy="160"
                  r="45"
                  fill="rgba(34,211,238,0.05)"
                  stroke="rgba(34,211,238,0.5)"
                />
                {/* Animated expanding pulse */}
                <circle
                  cx="200"
                  cy="160"
                  r="45"
                  fill="none"
                  stroke="rgba(239,68,68,0.5)"
                  strokeWidth="2"
                >
                  <animate
                    attributeName="r"
                    from="15"
                    to="140"
                    dur="2.8s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    from="0.9"
                    to="0"
                    dur="2.8s"
                    repeatCount="indefinite"
                  />
                </circle>

                {/* Ring Labels */}
                <text x="204" y="112" fill="#67e8f9" fontSize="9">
                  5 km
                </text>
                <text x="204" y="67" fill="#67e8f9" fontSize="9">
                  10 km
                </text>
                <text x="204" y="22" fill="#67e8f9" fontSize="9">
                  25 km
                </text>

                {/* Center Factory Node */}
                <circle cx="200" cy="160" r="8" fill="#ef4444" />
                <text
                  x="200"
                  y="179"
                  textAnchor="middle"
                  fill="#fca5a5"
                  fontSize="10"
                  fontWeight="bold"
                >
                  LINE DOWN
                </text>

                {/* Supplier Nodes */}
                {allMatches.map((m, idx) => {
                  const angle = ((idx * 137.5) % 360) * (Math.PI / 180);
                  const r = Math.min(130, Math.max(28, (m.distanceKm / 25) * 130));
                  const cx = 200 + Math.cos(angle) * r;
                  const cy = 160 + Math.sin(angle) * r;
                  const isConfirmed =
                    m.status === "CONFIRMED" || m.status === "QUOTED";
                  return (
                    <g key={m.id}>
                      <line
                        x1="200"
                        y1="160"
                        x2={cx}
                        y2={cy}
                        stroke={
                          isConfirmed
                            ? "rgba(52,211,153,0.45)"
                            : "rgba(34,211,238,0.25)"
                        }
                        strokeWidth="1"
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r="6"
                        fill={isConfirmed ? "#10b981" : "#22d3ee"}
                      />
                      <text
                        x={cx}
                        y={cy - 9}
                        textAnchor="middle"
                        fill="#e2e8f0"
                        fontSize="9"
                      >
                        {m.sellerName.slice(0, 14)} ({m.distanceKm}km)
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Right Column: Matched Suppliers + SMS Log */}
          <div className="lg:col-span-2 space-y-4">
            <div className="rounded-2xl border border-white/10 bg-zinc-950/90 p-5">
              <h2 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Matched Suppliers ({allMatches.length})
              </h2>
              {allMatches.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Waiting for matches on the selected request...
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {allMatches.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-white/10 bg-zinc-900/70 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white flex items-center gap-1">
                          {m.sellerName}
                          {m.verified && (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          )}
                        </span>
                        <span className="font-mono text-cyan-300">
                          {m.distanceKm} km
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-slate-400">
                        <span>
                          Qty: {m.availableQty}
                          {m.unitPrice ? ` · ₹${m.unitPrice}` : ""}
                        </span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-200">
                          {m.status} · {Math.round(m.confidence * 100)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-zinc-950/90 p-5">
              <h2 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-cyan-400" />
                Live SMS & SOS Broadcast Feed
              </h2>
              {!snapshot?.recentSms.length ? (
                <p className="text-xs text-slate-400">
                  No SMS dispatches logged yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {snapshot.recentSms.map((sms) => (
                    <div
                      key={sms.id}
                      className="rounded-lg border border-white/10 bg-zinc-900/60 p-2.5 text-[11px]"
                    >
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="font-mono text-cyan-300">{sms.to}</span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(sms.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-200 line-clamp-2">
                        {sms.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
