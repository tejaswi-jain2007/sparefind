"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { Navbar } from "@/components/Navbar";

const CLUSTER_PINS = [
  { label: "Butibori MIDC", lat: 20.9225, lng: 78.9985 },
  { label: "Hingna MIDC", lat: 21.1112, lng: 78.9834 },
  { label: "MIHAN SEZ", lat: 21.0631, lng: 79.0543 },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [type, setType] = useState<"DEALER" | "REPAIR_SHOP" | "FACTORY">(
    "DEALER"
  );
  const [name, setName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [address, setAddress] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [latitude, setLatitude] = useState("20.9225");
  const [longitude, setLongitude] = useState("78.9985");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleUseGps() {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
      },
      () => setError("Could not read GPS location. Pick a cluster pin below.")
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          name,
          ownerName,
          address,
          gstNumber: gstNumber || null,
          latitude: Number(latitude),
          longitude: Number(longitude),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to complete onboarding");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while saving organization");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-transparent text-slate-100">
      <Navbar />
      <main className="mx-auto max-w-xl px-4 py-10">
        <div className="rounded-2xl border border-white/10 bg-zinc-950/90 text-slate-100 p-6 shadow-sm">
          <h1 className="text-xl font-bold text-white">
            Complete Organization Onboarding
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Takes under 2 minutes. Verified dealers appear in buyer quotes.
          </p>

          {error && (
            <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300">
                Organization Type
              </label>
              <div className="mt-1 grid grid-cols-3 gap-2">
                {(["DEALER", "REPAIR_SHOP", "FACTORY"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      type === t
                        ? "border-amber-500 bg-amber-50 text-amber-800"
                        : "border-white/10 text-slate-300 hover:bg-white/5"
                    }`}
                  >
                    {t.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300">
                {type === "FACTORY" ? "Factory Name" : "Shop / Business Name"}
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Nagpur Bearings & Seals"
                className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300">
                Owner / Contact Name
              </label>
              <input
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. Salim Khan"
                className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300">
                Full Address
              </label>
              <textarea
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Shop/Plot no., MIDC Area, Nagpur"
                className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300">
                GST Number (Optional)
              </label>
              <input
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                placeholder="27AABCS9012H1Z8"
                className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-white/10 bg-zinc-900/60 p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-sm font-medium text-slate-100">
                  <MapPin className="h-4 w-4 text-cyan-400" />
                  Location Pin
                </span>
                <button
                  type="button"
                  onClick={handleUseGps}
                  className="text-xs font-semibold text-cyan-300 hover:underline"
                >
                  Use Current GPS
                </button>
              </div>

              <div className="mt-2 flex flex-wrap gap-2">
                {CLUSTER_PINS.map((pin) => (
                  <button
                    key={pin.label}
                    type="button"
                    onClick={() => {
                      setLatitude(String(pin.lat));
                      setLongitude(String(pin.lng));
                    }}
                    className="rounded-md border border-white/10 bg-zinc-950/90 text-slate-100 px-2.5 py-1 text-xs text-slate-300 hover:border-cyan-400"
                  >
                    {pin.label}
                  </button>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-zinc-950/90 text-slate-100 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-zinc-950/90 text-slate-100 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-cyan-400 text-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-300 disabled:opacity-50"
            >
              {loading ? "Saving..." : "Submit Onboarding"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
