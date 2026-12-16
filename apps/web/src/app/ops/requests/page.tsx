"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, AlertCircle, PlusCircle } from "lucide-react";
import { Navbar } from "@/components/Navbar";

interface RequestRow {
  id: string;
  requestNumber: string;
  machineName: string;
  urgency: "BREAKDOWN" | "TODAY" | "THIS_WEEK";
  status: string;
  createdAt: string;
  slaBreached: boolean;
  buyerOrg: { name: string; phone: string };
  items: Array<{
    id: string;
    rawPartNumber: string;
    description: string;
    quantity: number;
  }>;
}

const URGENCY_BADGE: Record<RequestRow["urgency"], string> = {
  BREAKDOWN: "bg-red-100 text-red-700",
  TODAY: "bg-amber-100 text-amber-800",
  THIS_WEEK: "bg-slate-100 text-slate-300",
};

export default function OpsRequestsPage() {
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [sort, setSort] = useState("urgency");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadRequests() {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ sort });
    if (statusFilter) params.set("status", statusFilter);
    try {
      const res = await fetch(`/api/requests?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Please sign in on /login");
        return;
      }
      setRequests(data.requests ?? []);
    } catch {
      setError("Failed to load requests");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, [statusFilter, sort]);

  return (
    <div className="min-h-screen bg-transparent text-slate-100">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Request Queue
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Live emergency spare requests sorted by urgency and SLA age.
            </p>
          </div>
          <Link
            href="/requests/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 text-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-300"
          >
            <PlusCircle className="h-4 w-4" />
            New Request
          </Link>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-white/15 bg-zinc-950/90 text-slate-100 px-3 py-1.5 text-sm"
          >
            <option value="">All Statuses</option>
            {[
              "OPEN",
              "MATCHING",
              "QUOTED",
              "CONFIRMED",
              "DISPATCHED",
              "DELIVERED",
              "NOT_FOUND",
              "CANCELLED",
            ].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-lg border border-white/15 bg-zinc-950/90 text-slate-100 px-3 py-1.5 text-sm"
          >
            <option value="urgency">Sort: Urgency First</option>
            <option value="age">Sort: Oldest First (SLA)</option>
            <option value="newest">Sort: Newest First</option>
          </select>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-8 text-sm text-slate-400">Loading queue...</div>
        ) : requests.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-white/15 bg-zinc-950/90 text-slate-100 p-8 text-center text-sm text-slate-400">
            No requests found.
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {requests.map((r) => (
              <Link
                key={r.id}
                href={`/ops/requests/${r.id}`}
                className="block rounded-xl border border-white/10 bg-zinc-950/90 text-slate-100 p-4 transition hover:border-cyan-400"
              >
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-white">
                      {r.requestNumber}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        URGENCY_BADGE[r.urgency]
                      }`}
                    >
                      {r.urgency}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-300">
                      {r.status}
                    </span>
                    {r.slaBreached && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                        <AlertCircle className="h-3 w-3" /> SLA &gt; 2h
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-xs text-slate-400">
                    <Clock className="h-3.5 w-3.5" />
                    {new Date(r.createdAt).toLocaleString()}
                  </div>
                </div>

                <div className="mt-2 text-sm font-medium text-slate-100">
                  {r.buyerOrg.name} Â· Machine: {r.machineName}
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  Parts:{" "}
                  {r.items
                    .map((it) => `${it.rawPartNumber} (${it.quantity} pcs)`)
                    .join(", ")}
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
