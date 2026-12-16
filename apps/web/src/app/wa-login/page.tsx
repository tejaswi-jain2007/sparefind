"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  QrCode,
  RefreshCw,
  Smartphone,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";

export default function WaLoginPage() {
  const [waStatus, setWaStatus] = useState<string>("checking");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [reconnecting, setReconnecting] = useState(false);

  useEffect(() => {
    let active = true;
    async function poll() {
      try {
        const res = await fetch("/api/wa/status");
        const data = await res.json();
        if (!active) return;
        setWaStatus(data.baileys ?? "offline");
        setQrDataUrl(data.qrDataUrl ?? null);
      } catch {
        if (active) setWaStatus("offline");
      }
    }
    poll();
    const timer = setInterval(poll, 3500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  async function handleReconnect() {
    setReconnecting(true);
    try {
      await fetch("/api/wa/status", { method: "POST" });
    } finally {
      setReconnecting(false);
    }
  }

  return (
    <div className="min-h-screen bg-transparent text-zinc-100">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-white/15 bg-zinc-950/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
                <QrCode className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-xl font-bold text-white sm:text-2xl">
                  WhatsApp Bot Login
                </h1>
                <p className="text-xs text-zinc-400">
                  Link your dedicated bot phone number via WhatsApp Linked Devices
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${
                waStatus === "connected"
                  ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
                  : waStatus === "qr_pending"
                  ? "bg-cyan-500/15 text-cyan-300 ring-cyan-500/30"
                  : "bg-red-500/15 text-red-300 ring-red-500/30"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  waStatus === "connected"
                    ? "animate-pulse bg-emerald-400"
                    : waStatus === "qr_pending"
                    ? "bg-cyan-400"
                    : "bg-red-400"
                }`}
              />
              Status: {waStatus}
            </span>
          </div>

          <div className="mt-8 grid gap-8 sm:grid-cols-2 sm:items-center">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/80 p-6">
              {waStatus === "connected" ? (
                <div className="flex flex-col items-center py-6 text-center">
                  <CheckCircle2 className="h-14 w-14 text-emerald-400" />
                  <div className="mt-3 text-base font-bold text-white">
                    Bot Connected &amp; Active
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    Your WhatsApp bot is listening for incoming requests and
                    broadcasting within 5 km.
                  </p>
                </div>
              ) : qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="WhatsApp Login QR"
                  className="h-52 w-52 rounded-2xl border-4 border-white bg-white p-1"
                />
              ) : (
                <div className="flex h-52 w-52 flex-col items-center justify-center text-center text-xs text-zinc-400">
                  <RefreshCw className="mb-2 h-6 w-6 animate-spin text-cyan-400" />
                  Generating QR Code...
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Smartphone className="h-4 w-4 text-cyan-400" />
                How to Connect
              </div>
              <ol className="list-decimal space-y-2 pl-4 text-xs leading-relaxed text-zinc-300">
                <li>
                  Open WhatsApp on your <strong>Bot Phone</strong>.
                </li>
                <li>
                  Go to <strong>Settings → Linked Devices → Link a Device</strong>.
                </li>
                <li>Scan the QR code on the left.</li>
                <li>
                  From any <strong>other phone</strong>, message <code>Hi</code>{" "}
                  to your Bot Phone!
                </li>
              </ol>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  onClick={handleReconnect}
                  disabled={reconnecting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-black hover:bg-emerald-300 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${reconnecting ? "animate-spin" : ""}`}
                  />
                  {waStatus === "connected"
                    ? "Disconnect & New QR"
                    : "Generate Fresh QR"}
                </button>
                <Link
                  href="/wa-bridge"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black px-4 py-2 text-xs font-semibold text-white hover:border-cyan-400"
                >
                  Open Simulator <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
