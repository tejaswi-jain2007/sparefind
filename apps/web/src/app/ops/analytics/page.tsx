"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, BarChart3, Download } from "lucide-react";
import { Navbar } from "@/components/Navbar";

interface SummaryData {
  totalRequests: number;
  totalOrders: number;
  activeVerifiedSellers: number;
  staleInventoryPct: number;
  countsByStatus: Record<string, number>;
  rates: {
    matchRatePct: number;
    quoteRatePct: number;
    confirmationRatePct: number;
    deliveryRatePct: number;
  };
}

interface TopPart {
  partNumber: string;
  requests: number;
  totalQty: number;
}

interface SlaBreach {
  id: string;
  requestNumber: string;
  machineName: string;
  urgency: string;
  createdAt: string;
  buyerOrg: { name: string };
}

export default function AnalyticsPage() {
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [topRequested, setTopRequested] = useState<TopPart[]>([]);
  const [topUnfilled, setTopUnfilled] = useState<TopPart[]>([]);
  const [breaches, setBreaches] = useState<SlaBreach[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/analytics/summary"),
      fetch("/api/analytics/parts/top"),
      fetch("/api/analytics/sla"),
    ])
      .then(async ([sRes, pRes, slaRes]) => {
        if (!sRes.ok) {
          const d = await sRes.json();
          setError(d.error ?? "Admin / Ops access required");
          return;
        }
        const [s, p, sla] = await Promise.all([
          sRes.json(),
          pRes.json(),
          slaRes.json(),
        ]);
        setSummary(s);
        setTopRequested(p.topRequested ?? []);
        setTopUnfilled(p.topUnfilled ?? []);
        setBreaches(sla.breaches ?? []);
      })
      .catch(() => setError("Failed to load analytics"));
  }, []);

  return (
    <div className="min-h-screen bg-transparent text-zinc-100">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
              <BarChart3 className="h-6 w-6 text-cyan-400" />
              Operations Analytics &amp; SLA
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Live funnel metrics, SLA breaches (&gt;2h without quote), and
              parts demand.
            </p>
          </div>
          <a
            href="/api/admin/export/csv"
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-bold text-black hover:bg-cyan-300"
          >
            <Download className="h-4 w-4" /> Export Requests CSV
          </a>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {error} — Sign in as Ops Admin (<code>9822000001</code>) on{" "}
            <a href="/login" className="underline">
              /login
            </a>
            .
          </div>
        )}

        {summary && (
          <div className="mt-6 space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-zinc-950 p-5">
                <div className="text-xs text-zinc-400">Total Requests</div>
                <div className="mt-1 font-mono text-3xl font-bold text-white">
                  {summary.totalRequests}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-zinc-950 p-5">
                <div className="text-xs text-zinc-400">Match Rate</div>
                <div className="mt-1 font-mono text-3xl font-bold text-cyan-400">
                  {summary.rates.matchRatePct}%
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-zinc-950 p-5">
                <div className="text-xs text-zinc-400">Total Orders</div>
                <div className="mt-1 font-mono text-3xl font-bold text-emerald-400">
                  {summary.totalOrders}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-zinc-950 p-5">
                <div className="text-xs text-zinc-400">Stale Inventory</div>
                <div className="mt-1 font-mono text-3xl font-bold text-amber-400">
                  {summary.staleInventoryPct}%
                </div>
              </div>
            </div>

            {/* Status Breakdown */}
            <div className="rounded-2xl border border-white/10 bg-zinc-950 p-5">
              <h2 className="text-sm font-bold text-white">
                Requests by Status
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
                {Object.entries(summary.countsByStatus).map(([status, count]) => (
                  <div
                    key={status}
                    className="rounded-xl border border-white/10 bg-black p-3 text-center"
                  >
                    <div className="font-mono text-lg font-bold text-white">
                      {count}
                    </div>
                    <div className="mt-0.5 text-[10px] font-semibold text-zinc-400">
                      {status}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* SLA Breaches */}
            <div className="rounded-2xl border border-white/10 bg-zinc-950 p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <AlertTriangle className="h-4 w-4 text-red-400" />
                SLA Breaches (&gt; 2h Without Quote) — {breaches.length}
              </h2>
              {breaches.length === 0 ? (
                <div className="mt-3 text-xs text-zinc-400">
                  Zero SLA breaches right now.
                </div>
              ) : (
                <div className="mt-3 space-y-2">
                  {breaches.map((b) => (
                    <Link
                      key={b.id}
                      href={`/ops/requests/${b.id}`}
                      className="flex items-center justify-between rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-2.5 text-xs hover:border-red-400"
                    >
                      <span>
                        <strong className="font-mono text-white">
                          {b.requestNumber}
                        </strong>{" "}
                        · {b.buyerOrg.name} · {b.machineName}
                      </span>
                      <span className="text-red-300">
                        {new Date(b.createdAt).toLocaleString()}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Top Requested & Top Unfilled */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-zinc-950 p-5">
                <h2 className="text-sm font-bold text-white">
                  Top Requested Parts
                </h2>
                <div className="mt-3 space-y-2 text-xs">
                  {topRequested.map((p) => (
                    <div
                      key={p.partNumber}
                      className="flex items-center justify-between border-b border-white/10 pb-1.5"
                    >
                      <span className="font-mono text-zinc-200">
                        {p.partNumber}
                      </span>
                      <span className="text-zinc-400">
                        {p.requests} reqs · {p.totalQty} pcs
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-zinc-950 p-5">
                <h2 className="text-sm font-bold text-white">
                  Top Unfilled Parts (NOT_FOUND)
                </h2>
                <div className="mt-3 space-y-2 text-xs">
                  {topUnfilled.length === 0 ? (
                    <div className="text-zinc-400">No unfilled parts yet.</div>
                  ) : (
                    topUnfilled.map((p) => (
                      <div
                        key={p.partNumber}
                        className="flex items-center justify-between border-b border-white/10 pb-1.5"
                      >
                        <span className="font-mono text-amber-300">
                          {p.partNumber}
                        </span>
                        <span className="text-zinc-400">
                          {p.requests} reqs · {p.totalQty} pcs
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
