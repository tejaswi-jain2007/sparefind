"use client";

import { useEffect, useState } from "react";
import { Truck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { DeliveryPhotoUpload } from "@/components/DeliveryPhotoUpload";

interface OrderRow {
  id: string;
  status: string;
  paymentStatus: string;
  trackingNote: string | null;
  createdAt: string;
  quote: {
    total: string;
    quantity: number;
    match: {
      sellerOrg: { name: string; phone: string };
      requestItem: {
        rawPartNumber: string;
        request: {
          requestNumber: string;
          buyerOrg: { name: string; phone: string };
        };
      };
    };
  };
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadOrders() {
    setLoading(true);
    try {
      const res = await fetch("/api/orders");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Please sign in on /login");
        return;
      }
      setOrders(data.orders ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  async function updateOrder(
    id: string,
    patch: { status?: string; paymentStatus?: string; trackingNote?: string }
  ) {
    const res = await fetch(`/api/orders/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await loadOrders();
    }
  }

  return (
    <div className="min-h-screen bg-transparent text-slate-100">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
          <Truck className="h-6 w-6 text-cyan-400" />
          Orders &amp; Delivery Tracking
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Track confirmed orders from packing through MIDC delivery.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-8 text-sm text-slate-400">Loading orders...</div>
        ) : orders.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-white/15 bg-zinc-950/90 text-slate-100 p-8 text-center text-sm text-slate-400">
            No orders yet. Confirm a quote on any request to create an order.
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {orders.map((o) => (
              <div
                key={o.id}
                className="rounded-2xl border border-white/10 bg-zinc-950/90 text-slate-100 p-5 shadow-sm"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-white">
                        {o.quote.match.requestItem.request.requestNumber}
                      </span>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                        {o.status}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-300">
                        Payment: {o.paymentStatus}
                      </span>
                    </div>
                    <div className="mt-1 text-sm text-slate-300">
                      {o.quote.match.requestItem.rawPartNumber} Â·{" "}
                      {o.quote.quantity} pcs Â· <strong>â‚¹{o.quote.total}</strong>
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      Buyer:{" "}
                      {o.quote.match.requestItem.request.buyerOrg.name} â†’
                      Seller: {o.quote.match.sellerOrg.name}
                    </div>
                  </div>

                  {o.status === "DISPATCHED" && (
                    <DeliveryPhotoUpload
                      key={`delivery-${o.id}`}
                      orderId={o.id}
                      onDeliveryConfirmed={() => {
                        setOrders((prev) =>
                          prev.map((ord) =>
                            ord.id === o.id
                              ? { ...ord, status: "DELIVERED" }
                              : ord
                          )
                        );
                      }}
                    />
                  )}

                  <div className="flex flex-wrap gap-2">
                    <select
                      value={o.status}
                      onChange={(e) =>
                        updateOrder(o.id, { status: e.target.value })
                      }
                      className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold"
                    >
                      {[
                        "CONFIRMED",
                        "PACKED",
                        "DISPATCHED",
                        "DELIVERED",
                        "RETURNED",
                        "CANCELLED",
                      ].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    <select
                      value={o.paymentStatus}
                      onChange={(e) =>
                        updateOrder(o.id, { paymentStatus: e.target.value })
                      }
                      className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs"
                    >
                      {["PENDING", "COD", "PAID"].map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
