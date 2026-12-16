"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Store, CheckCircle2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { OsmLocationPicker } from "@/components/OsmLocationPicker";

export default function SupplierJoinPage() {
  const router = useRouter();
  const [step, setStep] = useState<"PHONE" | "OTP" | "DETAILS">("PHONE");

  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);

  const [type, setType] = useState<"DEALER" | "REPAIR_SHOP" | "FACTORY">(
    "DEALER"
  );
  const [name, setName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [address, setAddress] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [latitude, setLatitude] = useState("22.6258");
  const [longitude, setLongitude] = useState("75.8035");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to send OTP");
        return;
      }
      setDevOtp(data.devOtp ?? null);
      setStep("OTP");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Invalid OTP");
        return;
      }
      if (!data.needsOnboarding) {
        router.push("/seller/inventory");
        router.refresh();
        return;
      }
      setStep("DETAILS");
    } finally {
      setBusy(false);
    }
  }

  function handleUseGps() {
    if (!navigator.geolocation) {
      setError("Geolocation not supported");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
      },
      () => setError("Could not get GPS. Pick a cluster pin below.")
    );
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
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
        setError(data.error ?? "Could not complete registration");
        return;
      }
      router.push("/seller/inventory");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-transparent text-zinc-100">
      <Navbar />
      <main className="mx-auto max-w-xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-white/15 bg-zinc-950/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-400 ring-1 ring-emerald-400/30">
              <Store className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-white">
                Become an Emergency Supplier
              </h1>
              <p className="text-xs text-zinc-400">
                Register in 60 seconds, add your spare parts, and start getting
                5 km WhatsApp alerts.
              </p>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          )}

          {step === "PHONE" && (
            <form onSubmit={handleSendOtp} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-300">
                  Your WhatsApp Mobile Number
                </label>
                <input
                  type="tel"
                  required
                  placeholder="10-digit mobile (e.g. 9876543210)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-white/15 px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-black hover:bg-emerald-300 disabled:opacity-50"
              >
                {busy ? "Sending OTP..." : "Verify WhatsApp Number →"}
              </button>
            </form>
          )}

          {step === "OTP" && (
            <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
              {devOtp && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                  Dev OTP: <strong className="text-sm">{devOtp}</strong>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-zinc-300">
                  Enter 6-digit OTP sent to {phone}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  className="mt-1.5 w-full rounded-xl border border-white/15 px-3.5 py-2.5 text-center text-lg tracking-widest"
                />
              </div>
              <button
                type="submit"
                disabled={busy || code.length !== 6}
                className="w-full rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-black hover:bg-emerald-300 disabled:opacity-50"
              >
                {busy ? "Verifying..." : "Continue to Shop Details →"}
              </button>
            </form>
          )}

          {step === "DETAILS" && (
            <form onSubmit={handleCreateOrg} className="mt-6 space-y-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                <CheckCircle2 className="h-4 w-4" /> Phone verified ({phone})
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(["DEALER", "REPAIR_SHOP", "FACTORY"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`rounded-lg border px-2 py-2 text-xs font-semibold ${
                      type === t
                        ? "border-emerald-400 bg-emerald-400/15 text-emerald-300"
                        : "border-white/15 text-zinc-400"
                    }`}
                  >
                    {t.replace("_", " ")}
                  </button>
                ))}
              </div>

              <input
                required
                placeholder="Shop / Business Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-white/15 px-3.5 py-2.5 text-sm"
              />
              <input
                required
                placeholder="Owner Name"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full rounded-xl border border-white/15 px-3.5 py-2.5 text-sm"
              />
              <textarea
                required
                rows={2}
                placeholder="Shop Address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-white/15 px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="GST Number (Optional)"
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                className="w-full rounded-xl border border-white/15 px-3.5 py-2.5 text-sm"
              />

              <OsmLocationPicker
                latitude={Number(latitude)}
                longitude={Number(longitude)}
                label="Pin Your Shop / Warehouse on OpenStreetMap"
                onChange={(lat, lng, addr) => {
                  setLatitude(String(lat));
                  setLongitude(String(lng));
                  if (addr && !address.trim()) setAddress(addr);
                }}
              />

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-black hover:bg-emerald-300 disabled:opacity-50"
              >
                {busy
                  ? "Creating Supplier Account..."
                  : "Register & Add Parts Now →"}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
