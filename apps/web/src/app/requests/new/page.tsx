"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Trash2, ImagePlus, AlertTriangle } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { OsmLocationPicker } from "@/components/OsmLocationPicker";

interface LineItemDraft {
  rawPartNumber: string;
  description: string;
  quantity: number;
  photoUrl: string | null;
  uploading?: boolean;
}

export default function NewRequestPage() {
  const [machineName, setMachineName] = useState("");
  const [urgency, setUrgency] = useState<"BREAKDOWN" | "TODAY" | "THIS_WEEK">(
    "BREAKDOWN"
  );
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [latitude, setLatitude] = useState(22.6258);
  const [longitude, setLongitude] = useState(75.8035);
  const [contactPhone, setContactPhone] = useState("");
  const [items, setItems] = useState<LineItemDraft[]>([
    { rawPartNumber: "", description: "", quantity: 1, photoUrl: null },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdReq, setCreatedReq] = useState<{
    id: string;
    requestNumber: string;
    sos?: boolean;
  } | null>(null);
  const [sosMode, setSosMode] = useState(false);

  async function handlePhotoUpload(index: number, file: File) {
    setItems((prev) =>
      prev.map((it, i) => (i === index ? { ...it, uploading: true } : it))
    );
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/uploads", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Photo upload failed");
        return;
      }
      setItems((prev) =>
        prev.map((it, i) =>
          i === index ? { ...it, photoUrl: data.url, uploading: false } : it
        )
      );
    } catch {
      setError("Failed to upload photo");
      setItems((prev) =>
        prev.map((it, i) => (i === index ? { ...it, uploading: false } : it))
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const endpoint = sosMode ? "/api/requests/sos" : "/api/requests";
      const body = {
        machineName,
        urgency: sosMode ? "BREAKDOWN" : urgency,
        deliveryAddress,
        contactPhone: contactPhone || undefined,
        items: items.map((it) => ({
          rawPartNumber: it.rawPartNumber,
          description: it.description,
          quantity: Number(it.quantity),
          photoUrl: it.photoUrl,
        })),
      };

      const bodyWithCoords = {
        ...body,
        latitude,
        longitude,
      };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyWithCoords),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ?? "Please sign in as a Factory or Buyer on /login first."
        );
        return;
      }
      setCreatedReq({ ...data.request, sos: data.sos });
    } catch {
      setError("Network error while creating request");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-transparent text-slate-100">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-white/10 bg-zinc-950/90 text-slate-100 p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-500" />
            <h1 className="text-xl font-bold text-white">
              Raise Emergency Spare Request
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Tell us the part number, machine, and urgency. Ops confirms local
            stock in under 2 hours.
          </p>

          {error && (
            <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {createdReq ? (
            <div className="mt-6 rounded-xl p-6 text-center">
              {createdReq.sos ? (
                <div className="rounded-xl border border-red-500/30 bg-red-50 p-6 text-center">
                  <div className="text-sm font-bold text-red-700 mb-2">
                    🚨 SOS LINE DOWN BROADCAST SENT
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-white">
                    {createdReq.requestNumber}
                  </div>
                  <p className="mt-2 text-sm text-red-600">
                    Alerts sent to nearby dealers via WhatsApp + SMS
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                  <div className="text-sm font-semibold text-emerald-700">
                    Request Created
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-white">
                    {createdReq.requestNumber}
                  </div>
                  <p className="mt-2 text-sm text-slate-300">
                    SpareFind Ops has received your request and is checking nearby
                    verified dealers.
                  </p>
                </div>
              )}
              <div className="mt-4 flex justify-center gap-3">
                <Link
                  href={`/ops/requests/${createdReq.id}`}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  View Request Status
                </Link>
                <button
                  onClick={() => {
                    setCreatedReq(null);
                    setItems([
                      {
                        rawPartNumber: "",
                        description: "",
                        quantity: 1,
                        photoUrl: null,
                      },
                    ]);
                  }}
                  className="rounded-lg border border-white/15 bg-zinc-950/90 text-slate-100 px-4 py-2 text-xs font-semibold text-slate-300"
                >
                  Raise Another
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-300">
                  Urgency
                </label>
                <div className="mt-1 grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "BREAKDOWN", label: "Breakdown (Line Stopped)" },
                      { id: "TODAY", label: "Needed Today" },
                      { id: "THIS_WEEK", label: "This Week" },
                    ] as const
                  ).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setUrgency(u.id)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                        urgency === u.id
                          ? u.id === "BREAKDOWN"
                            ? "border-red-500 bg-red-50 text-red-700"
                            : "border-amber-500 bg-amber-50 text-amber-800"
                          : "border-white/10 text-slate-300 hover:bg-white/5"
                      }`}
                    >
                      {u.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* SOS Line Down Toggle */}
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-4">
                <div className="flex items-center gap-3">
                  <input
                    id="sos-mode"
                    type="checkbox"
                    checked={sosMode}
                    onChange={(e) => setSosMode(e.target.checked)}
                    className="w-4 h-4 text-red-600 bg-red-500/10 border-red-500 rounded focus:ring-red-500"
                  />
                  <label htmlFor="sos-mode" className="flex flex-col cursor-pointer">
                    <span className="flex items-center gap-1 text-sm font-semibold text-white">
                      <span className="w-2 h-2 rounded-full bg-red-500"></span>
                      LINE DOWN - SOS BROADCAST
                    </span>
                    <span className="text-xs text-red-300 mt-0.5">
                      Broadcasts to all verified suppliers within 5 km + SMS alerts
                    </span>
                  </label>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-300">
                    Machine Name
                  </label>
                  <input
                    required
                    placeholder="e.g. CNC Lathe #3 / Hydraulic Press"
                    value={machineName}
                    onChange={(e) => setMachineName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300">
                    Contact Phone (optional)
                  </label>
                  <input
                    placeholder="Defaults to your login phone"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300">
                  Delivery Address
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="Plot no., Industrial Area"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 text-sm"
                />
              </div>

              <OsmLocationPicker
                latitude={latitude}
                longitude={longitude}
                label="Pin Breakdown / Delivery Location (OpenStreetMap)"
                onChange={(lat, lng, addr) => {
                  setLatitude(lat);
                  setLongitude(lng);
                  if (addr && !deliveryAddress.trim()) setDeliveryAddress(addr);
                }}
              />

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-100">
                    Required Parts
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) => [
                        ...prev,
                        {
                          rawPartNumber: "",
                          description: "",
                          quantity: 1,
                          photoUrl: null,
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Another Part
                  </button>
                </div>

                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-white/10 bg-zinc-900/60 p-4"
                  >
                    <div className="grid gap-3 sm:grid-cols-4">
                      <input
                        required
                        placeholder="Part No (e.g. 6205-2RS)"
                        value={item.rawPartNumber}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? { ...it, rawPartNumber: e.target.value }
                                : it
                            )
                          )
                        }
                        className="rounded-lg border border-white/15 bg-zinc-950/90 text-slate-100 px-3 py-2 text-sm"
                      />
                      <input
                        required
                        placeholder="Description / Specs"
                        value={item.description}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? { ...it, description: e.target.value }
                                : it
                            )
                          )
                        }
                        className="rounded-lg border border-white/15 bg-zinc-950/90 text-slate-100 px-3 py-2 text-sm sm:col-span-2"
                      />
                      <input
                        required
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? { ...it, quantity: Number(e.target.value) }
                                : it
                            )
                          )
                        }
                        className="rounded-lg border border-white/15 bg-zinc-950/90 text-slate-100 px-3 py-2 text-sm"
                      />
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-950/90 text-slate-100 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10">
                        <ImagePlus className="h-4 w-4 text-cyan-400" />
                        {item.uploading
                          ? "Uploading..."
                          : item.photoUrl
                          ? "Change Photo"
                          : "Attach Part Photo"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handlePhotoUpload(idx, f);
                          }}
                        />
                      </label>

                      {item.photoUrl && (
                        <img
                          src={item.photoUrl}
                          alt="Part preview"
                          className="h-12 w-12 rounded-lg border border-white/10 object-cover"
                        />
                      )}

                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-xs text-red-600 hover:underline"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-cyan-400 text-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-300 disabled:opacity-50"
              >
                {submitting ? "Submitting Request..." : "Submit Request"}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
