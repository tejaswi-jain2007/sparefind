"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Store,
  Package,
  MapPin,
  CheckCircle2,
  Send,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";

interface SellerOrg {
  id: string;
  name: string;
  type: string;
  phone: string;
  address: string;
  verified: boolean;
  _count: { inventory: number };
}

interface NearbyRequest {
  id: string;
  requestNumber: string;
  machineName: string;
  urgency: string;
  deliveryAddress: string;
  status: string;
  distanceKm: number | null;
  alreadyConfirmed: boolean;
  createdAt: string;
  items: Array<{
    id: string;
    rawPartNumber: string;
    description: string;
    quantity: number;
    photoUrl: string | null;
  }>;
}

export default function SupplierDashboardPage() {
  const [org, setOrg] = useState<SellerOrg | null>(null);
  const [requests, setRequests] = useState<NearbyRequest[]>([]);
  const [priceByReq, setPriceByReq] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/seller/requests");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Please sign in as a Supplier/Dealer on /login");
        return;
      }
      setOrg(data.organization);
      setRequests(data.requests ?? []);
    } catch {
      setError("Failed to load supplier dashboard");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleSeedParts() {
    setBanner(null);
    const res = await fetch("/api/seller/seed-sample-parts", { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      setBanner(
        `Added ${data.addedCount} common industrial spare parts (bearings, sensors, belts, valves) to your stock!`
      );
      await loadDashboard();
    }
  }

  async function handleRespond(reqId: string) {
    setBusyId(reqId);
    setError(null);
    setBanner(null);
    const priceRaw = priceByReq[reqId];
    try {
      const res = await fetch(`/api/seller/requests/${reqId}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitPrice: priceRaw ? Number(priceRaw) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to send response");
        return;
      }
      setBanner(data.reply ?? "Your contact & location have been sent to the buyer on WhatsApp!");
      await loadDashboard();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-screen bg-transparent text-slate-100">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
              <Store className="h-6 w-6 text-cyan-400" />
              Supplier Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              View live buyer needs around you and send your contact &amp;
              location on WhatsApp in one click.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleSeedParts}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <Sparkles className="h-4 w-4 text-cyan-400" />
              Add 10 Sample Parts
            </button>
            <Link
              href="/seller/inventory"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Package className="h-4 w-4" />
              Manage Inventory
            </Link>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error} â€” Sign in with your supplier phone on{" "}
            <a href="/login" className="font-semibold underline">
              /login
            </a>{" "}
            (or demo dealer <code>9822002001</code>).
          </div>
        )}

        {banner && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {banner}
          </div>
        )}

        {org && (
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-zinc-950/90 text-slate-100 p-5 shadow-sm sm:col-span-2">
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-white">
                  {org.name}
                </span>
                {org.verified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    Pending Verification
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                <MapPin className="h-3.5 w-3.5" />
                {org.address} Â· {org.phone}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-zinc-950/90 text-slate-100 p-5 shadow-sm">
              <div className="text-xs font-medium uppercase text-slate-400">
                Parts in Your Stock
              </div>
              <div className="mt-1 text-3xl font-bold text-white">
                {org._count.inventory}
              </div>
              <Link
                href="/seller/inventory"
                className="mt-1 inline-block text-xs font-semibold text-cyan-400 hover:underline"
              >
                Add / Upload Excel â†’
              </Link>
            </div>
          </div>
        )}

        {/* Live Buyer Needs */}
        <div className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">
              Live Buyer Needs Nearby ({requests.length})
            </h2>
            <button
              onClick={loadDashboard}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-zinc-950/90 text-slate-100 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/5"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
          </div>

          {loading ? (
            <div className="mt-6 text-sm text-slate-400">
              Loading nearby requests...
            </div>
          ) : requests.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-white/15 bg-zinc-950/90 text-slate-100 p-8 text-center text-sm text-slate-400">
              No active buyer requests right now.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {requests.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-white/10 bg-zinc-950/90 text-slate-100 p-5 shadow-sm"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-white">
                          {r.requestNumber}
                        </span>
                        <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                          {r.urgency}
                        </span>
                        {r.distanceKm !== null && (
                          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                            {r.distanceKm} km away
                          </span>
                        )}
                        {r.alreadyConfirmed && (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            You Responded
                          </span>
                        )}
                      </div>

                      <div className="text-sm font-semibold text-white">
                        {r.items
                          .map((i) => `${i.rawPartNumber} (${i.quantity} pcs)`)
                          .join(", ")}
                      </div>
                      <div className="text-xs text-slate-300">
                        Machine: <strong>{r.machineName}</strong> Â· Location:{" "}
                        <strong>{r.deliveryAddress}</strong>
                      </div>
                      <div className="text-xs text-slate-400">
                        {new Date(r.createdAt).toLocaleString()}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      {r.items[0]?.photoUrl && (
                        <a
                          href={r.items[0].photoUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <img
                            src={r.items[0].photoUrl}
                            alt="Part"
                            className="h-14 w-14 rounded-lg border border-white/10 object-cover"
                          />
                        </a>
                      )}
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          placeholder="Price â‚¹ (opt)"
                          value={priceByReq[r.id] ?? ""}
                          onChange={(e) =>
                            setPriceByReq((prev) => ({
                              ...prev,
                              [r.id]: e.target.value,
                            }))
                          }
                          className="w-28 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs"
                        />
                        <button
                          onClick={() => handleRespond(r.id)}
                          disabled={busyId === r.id}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {busyId === r.id
                            ? "Sending..."
                            : "HAA! Mere Paas Hai"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
