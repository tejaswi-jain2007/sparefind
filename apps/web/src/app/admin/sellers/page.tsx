"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Navbar } from "@/components/Navbar";

interface OrgRow {
  id: string;
  name: string;
  type: string;
  phone: string;
  address: string;
  gstNumber: string | null;
  verified: boolean;
  _count: { inventory: number; buyerRequests: number };
}

export default function AdminSellersPage() {
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("Near IIST, Indore");
  const [creating, setCreating] = useState(false);

  async function loadOrgs() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/organizations");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Admin access required");
        return;
      }
      setOrgs(data.organizations ?? []);
    } catch {
      setError("Failed to load organizations");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrgs();
  }, []);

  async function toggleVerify(id: string, verified: boolean) {
    const res = await fetch(`/api/admin/organizations/${id}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ verified }),
    });
    if (res.ok) {
      setOrgs((prev) =>
        prev.map((o) => (o.id === id ? { ...o, verified } : o))
      );
    }
  }

  async function handleAddRealSupplier(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          ownerName,
          phone,
          address,
          seedParts: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to add supplier");
        return;
      }
      setName("");
      setOwnerName("");
      setPhone("");
      await loadOrgs();
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="min-h-screen bg-transparent text-slate-100">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Seller &amp; Organization Verification
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Only verified sellers appear in buyer quotes (FR-AUTH-05).
            </p>
          </div>
          <button
            onClick={loadOrgs}
            className="rounded-lg border border-white/10 bg-zinc-950/90 text-slate-100 px-3 py-1.5 text-sm font-medium text-slate-300 hover:bg-white/5"
          >
            Refresh
          </button>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error} â€” Sign in as Ops Admin (<code>9822000001</code>) on{" "}
            <a href="/login" className="underline">
              /login
            </a>
            .
          </div>
        )}

        <form
          onSubmit={handleAddRealSupplier}
          className="mt-6 rounded-2xl border border-white/10 bg-zinc-950/90 text-slate-100 p-5 shadow-sm"
        >
          <h2 className="text-sm font-bold text-white">
            Quick-Add Real Supplier (Auto-Verified + 10 Sample Parts)
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <input
              required
              placeholder="Shop Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-lg border border-white/15 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Owner Name"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="rounded-lg border border-white/15 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="WhatsApp Phone (10 digits)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded-lg border border-white/15 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="rounded-lg border border-white/15 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="mt-3 rounded-lg bg-cyan-400 text-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-300 disabled:opacity-50"
          >
            {creating ? "Adding..." : "Add Verified Supplier + 10 Parts"}
          </button>
        </form>

        {loading ? (
          <div className="mt-8 text-sm text-slate-400">
            Loading organizations...
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {orgs.map((org) => (
              <div
                key={org.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-zinc-950/90 text-slate-100 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">
                      {org.name}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-300">
                      {org.type}
                    </span>
                    {org.verified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-cyan-300">
                        <XCircle className="h-3.5 w-3.5" />
                        Pending
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {org.phone} Â· {org.address}
                    {org.gstNumber ? ` Â· GST: ${org.gstNumber}` : ""}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    Inventory items: {org._count.inventory} Â· Requests:{" "}
                    {org._count.buyerRequests}
                  </div>
                </div>

                <div className="flex gap-2">
                  {!org.verified ? (
                    <button
                      onClick={() => toggleVerify(org.id, true)}
                      className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Verify Seller
                    </button>
                  ) : (
                    <button
                      onClick={() => toggleVerify(org.id, false)}
                      className="rounded-lg border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/5"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
