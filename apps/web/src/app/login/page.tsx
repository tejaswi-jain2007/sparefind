"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"PHONE" | "OTP">("PHONE");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to send OTP");
        if (data.retryAfterSec) setCooldown(data.retryAfterSec);
        return;
      }
      setDevOtp(data.devOtp ?? null);
      setCooldown(60);
      setStep("OTP");
    } catch {
      setError("Network error while sending OTP");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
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

      if (data.needsOnboarding) {
        router.push("/onboarding");
      } else if (
        ["ADMIN", "SUPER_ADMIN", "OPS", "SALES"].includes(data.user?.role)
      ) {
        router.push("/admin/sellers");
      } else {
        router.push("/");
      }
      router.refresh();
    } catch {
      setError("Network error while verifying OTP");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-transparent text-slate-100">
      <Navbar />
      <main className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-2xl border border-white/10 bg-zinc-950/90 text-slate-100 p-6 shadow-sm">
          <h1 className="text-xl font-bold text-white">
            Sign in with Phone OTP
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Buyers, dealers, and SpareFind Ops use one-tap phone verification.
          </p>

          {error && (
            <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {step === "PHONE" ? (
            <form onSubmit={handleSendOtp} className="mt-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-300">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  required
                  placeholder="9822001001 or +919822001001"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-cyan-400 text-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-cyan-300 disabled:opacity-50"
              >
                {loading ? "Sending..." : "Send OTP"}
              </button>

              <div className="rounded-lg bg-zinc-900/60 p-3 text-xs text-slate-300">
                <div className="font-semibold text-slate-300">
                  Seeded Pilot Numbers:
                </div>
                <div className="mt-1 space-y-0.5">
                  <div>Ops Admin: <code>9822000001</code></div>
                  <div>Dealer (Salim): <code>9822002001</code></div>
                  <div>Factory (Ramesh): <code>9822001001</code></div>
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
              {devOtp && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  Dev OTP: <strong className="text-sm">{devOtp}</strong> (valid
                  for 10 minutes)
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-300">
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
                  className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 text-center text-lg tracking-widest focus:border-amber-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading || code.length !== 6}
                className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {loading ? "Verifying..." : "Verify & Continue"}
              </button>

              <div className="flex items-center justify-between text-xs text-slate-400">
                <button
                  type="button"
                  onClick={() => {
                    setStep("PHONE");
                    setCode("");
                    setError(null);
                  }}
                  className="hover:underline"
                >
                  Change number
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || loading}
                  onClick={handleSendOtp}
                  className="font-medium text-cyan-400 disabled:text-slate-400"
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
