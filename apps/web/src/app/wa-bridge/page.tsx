"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRightLeft,
  CheckCheck,
  QrCode,
  Radar,
  RefreshCw,
  RotateCcw,
  Send,
  Smartphone,
  Wifi,
  Zap,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useLang } from "@/lib/i18n";

interface ChatMsg {
  sender: "user" | "bot";
  text: string;
  time: string;
}

function nowTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function WaBridgePage() {
  const { t } = useLang();
  const [waStatus, setWaStatus] = useState<string>("checking");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);

  const [lastRequestNum, setLastRequestNum] = useState<string | null>(null);
  const [broadcastCount, setBroadcastCount] = useState(0);

  const [buyerPhone, setBuyerPhone] = useState("+919822001001");
  const [buyerInput, setBuyerInput] = useState("");
  const [buyerMsgs, setBuyerMsgs] = useState<ChatMsg[]>([
    {
      sender: "bot",
      text: "Namaste! Tap 'Hi' below to start an emergency spare request.",
      time: "12:00",
    },
  ]);

  const [sellerPhone, setSellerPhone] = useState("+919822002001");
  const [sellerInput, setSellerInput] = useState("");
  const [sellerMsgs, setSellerMsgs] = useState<ChatMsg[]>([
    {
      sender: "bot",
      text: "5 km radius alerts from nearby factories will appear here automatically.",
      time: "12:00",
    },
  ]);

  const buyerEndRef = useRef<HTMLDivElement>(null);
  const sellerEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    buyerEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [buyerMsgs]);

  useEffect(() => {
    sellerEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [sellerMsgs]);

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
    const timer = setInterval(poll, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  async function handleWhatsappLogin() {
    setShowQrModal(true);
    if (waStatus === "connected" || waStatus === "disconnected") {
      setReconnecting(true);
      try {
        await fetch("/api/wa/status", { method: "POST" });
      } finally {
        setReconnecting(false);
      }
    }
  }

  async function sendBuyerText(text: string) {
    if (!text.trim()) return;
    setBuyerMsgs((prev) => [
      ...prev,
      { sender: "user", text, time: nowTime() },
    ]);

    const res = await fetch("/api/wa/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from: buyerPhone, text }),
    });
    const data = await res.json();

    if (data.requestNumber) {
      setLastRequestNum(data.requestNumber);
    }
    if (data.reply) {
      setBuyerMsgs((prev) => [
        ...prev,
        { sender: "bot", text: data.reply, time: nowTime() },
      ]);
    }
    if (data.broadcast?.dispatched?.length) {
      setBroadcastCount((c) => c + data.broadcast.dispatched.length);
      const alerts: ChatMsg[] = data.broadcast.dispatched.map(
        (d: { sellerName: string; distanceKm: number; message: string }) => ({
          sender: "bot" as const,
          text: `📡 Alert to ${d.sellerName} (${d.distanceKm} km):\n${d.message}`,
          time: nowTime(),
        })
      );
      setSellerMsgs((prev) => [...prev, ...alerts]);
    }
  }

  async function sendSellerText(text: string) {
    if (!text.trim()) return;
    setSellerMsgs((prev) => [
      ...prev,
      { sender: "user", text, time: nowTime() },
    ]);

    const res = await fetch("/api/wa/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from: sellerPhone, text }),
    });
    const data = await res.json();

    if (data.reply) {
      setSellerMsgs((prev) => [
        ...prev,
        { sender: "bot", text: data.reply, time: nowTime() },
      ]);
    }
    if (data.buyerNotified?.message) {
      setBuyerMsgs((prev) => [
        ...prev,
        { sender: "bot", text: data.buyerNotified.message, time: nowTime() },
      ]);
    }
  }

  function resetDemo() {
    setLastRequestNum(null);
    setBroadcastCount(0);
    setBuyerMsgs([
      {
        sender: "bot",
        text: "Namaste! Tap 'Hi' below to start an emergency spare request.",
        time: nowTime(),
      },
    ]);
    setSellerMsgs([
      {
        sender: "bot",
        text: "5 km radius alerts from nearby factories will appear here automatically.",
        time: nowTime(),
      },
    ]);
  }

  const buyerQuickChips = [
    "Hi",
    "1",
    "SKF 6205-2RS",
    "4",
    "Lathe #1",
    "Butibori MIDC",
    "1",
    "CONFIRM",
  ];
  const sellerQuickChips = [
    lastRequestNum ? `HAA ${lastRequestNum}` : "HAA",
    lastRequestNum ? `HAA ${lastRequestNum} 320` : "YES",
    "STOCK",
  ];

  return (
    <div className="relative min-h-screen bg-black text-zinc-100">
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          backgroundImage:
            "radial-gradient(circle at 15% 20%, rgba(16, 185, 129, 0.08), transparent 40%), radial-gradient(circle at 85% 80%, rgba(34, 211, 238, 0.08), transparent 40%)",
        }}
      />

      <Navbar />

      <main className="relative z-10 mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Top Control & WhatsApp Login Header */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-zinc-950/90 p-5 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
                <ArrowRightLeft className="h-4 w-4" />
              </span>
              <div>
                <h1 className="text-xl font-bold text-white sm:text-2xl">
                  {t.waPage.title}
                </h1>
                <p className="text-xs text-zinc-400">
                  {t.waPage.subtitle}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${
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
              Bot: {waStatus}
            </span>

            <button
              onClick={handleWhatsappLogin}
              disabled={reconnecting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-black transition hover:bg-emerald-300 disabled:opacity-50"
            >
              <QrCode className="h-4 w-4" />
              {waStatus === "connected"
                ? "Switch / Reconnect WhatsApp"
                : "WhatsApp Login (QR)"}
            </button>
          </div>
        </div>

        {/* QR Code Panel (shown when not connected or when user clicked Login) */}
        {(showQrModal || waStatus !== "connected") && (
          <div className="mt-4 flex flex-col items-center justify-between gap-4 rounded-2xl border border-cyan-500/30 bg-zinc-950/90 p-5 sm:flex-row">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-cyan-300">
                <Smartphone className="h-4 w-4" />
                Connect Your Bot WhatsApp Number
              </div>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-zinc-400">
                1. Open WhatsApp on your bot phone → <strong>Linked Devices</strong> →{" "}
                <strong>Link a Device</strong>.<br />
                2. Scan this QR code. Once connected, message this number from
                any other phone!
              </p>
              {showQrModal && (
                <button
                  onClick={() => setShowQrModal(false)}
                  className="mt-2 text-xs text-zinc-500 underline hover:text-zinc-300"
                >
                  Hide QR Panel
                </button>
              )}
            </div>
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="WhatsApp QR Code"
                className="h-40 w-40 rounded-2xl border-4 border-white bg-white p-1"
              />
            ) : (
              <div className="flex h-36 w-36 flex-col items-center justify-center rounded-2xl border border-white/10 bg-black text-center text-xs text-zinc-400">
                <RefreshCw className="mb-2 h-5 w-5 animate-spin text-cyan-400" />
                {waStatus === "connected" ? "Connected!" : "Loading QR..."}
              </div>
            )}
          </div>
        )}

        {/* Telemetry Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-zinc-950/80 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
              <Radar className="h-3.5 w-3.5 text-cyan-400" />
              {t.waPage.radiusLabel}
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-white">
              5.0 km
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-zinc-950/80 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
              <Zap className="h-3.5 w-3.5 text-emerald-400" />
              {t.waPage.latestReqLabel}
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-emerald-400">
              {lastRequestNum ?? "—"}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-zinc-950/80 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
              <Send className="h-3.5 w-3.5 text-cyan-400" />
              {t.waPage.alertsSentLabel}
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-white">
              {broadcastCount}
            </div>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-950/80 p-3.5">
            <div>
              <div className="text-[11px] font-medium text-zinc-400">
                Simulator
              </div>
              <div className="mt-1 text-xs font-semibold text-zinc-200">
                Live DB Mode
              </div>
            </div>
            <button
              onClick={resetDemo}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-xs font-semibold text-zinc-300 hover:border-cyan-400 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>

        {/* Dual Slim iPhone 15 Pro Simulators */}
        <div className="mt-8 flex flex-wrap items-start justify-center gap-10">
          {/* PHONE 1: BUYER */}
          <div className="relative mx-auto flex w-[300px] flex-col rounded-[3rem] border-[8px] border-zinc-800 bg-black shadow-2xl ring-1 ring-white/15">
            {/* Side hardware buttons */}
            <div className="absolute -left-[11px] top-24 h-8 w-[3px] rounded-l bg-zinc-700" />
            <div className="absolute -left-[11px] top-36 h-12 w-[3px] rounded-l bg-zinc-700" />
            <div className="absolute -right-[11px] top-28 h-14 w-[3px] rounded-r bg-zinc-700" />

            <div className="flex flex-col overflow-hidden rounded-[2.45rem] bg-black">
              {/* Dynamic Island + Status Bar */}
              <div className="flex items-center justify-between bg-zinc-950 px-5 pb-2 pt-3 text-[10px] font-semibold text-zinc-200">
                <span>9:41</span>
                <div className="h-5 w-22 rounded-full bg-black ring-1 ring-zinc-800" />
                <span className="flex items-center gap-1">
                  <Wifi className="h-3 w-3" /> 5G
                </span>
              </div>

              {/* WhatsApp Header */}
              <div className="flex items-center justify-between border-b border-white/10 bg-[#075e54]/90 px-3 py-2 text-white">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-400 text-[11px] font-bold text-black">
                    B
                  </div>
                  <div>
                    <div className="text-xs font-bold leading-tight">
                      Needy Buyer
                    </div>
                    <div className="text-[9px] text-emerald-200">online</div>
                  </div>
                </div>
                <input
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  className="w-26 rounded border border-white/20 bg-black/40 px-1.5 py-0.5 text-[10px] text-white"
                />
              </div>

              {/* Chat Wallpaper & Bubbles */}
              <div className="flex h-[410px] flex-col gap-2 overflow-y-auto bg-[#0b141a] p-3">
                {buyerMsgs.map((m, i) => (
                  <div
                    key={i}
                    className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-2.5 py-1.5 text-[11px] leading-snug shadow ${
                      m.sender === "user"
                        ? "ml-auto rounded-tr-sm bg-[#005c4b] text-white"
                        : "rounded-tl-sm bg-[#202c33] text-zinc-100"
                    }`}
                  >
                    <div>{m.text}</div>
                    <div className="mt-0.5 flex items-center justify-end gap-1 text-[9px] text-zinc-400">
                      <span>{m.time}</span>
                      {m.sender === "user" && (
                        <CheckCheck className="h-2.5 w-2.5 text-cyan-400" />
                      )}
                    </div>
                  </div>
                ))}
                <div ref={buyerEndRef} />
              </div>

              {/* One-Click Quick Chips */}
              <div className="flex gap-1 overflow-x-auto border-t border-white/10 bg-zinc-950 px-2.5 py-1.5">
                {buyerQuickChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void sendBuyerText(chip)}
                    className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const t = buyerInput;
                  setBuyerInput("");
                  void sendBuyerText(t);
                }}
                className="flex items-center gap-1.5 bg-zinc-950 px-2.5 pb-2 pt-1"
              >
                <input
                  value={buyerInput}
                  onChange={(e) => setBuyerInput(e.target.value)}
                  placeholder="Message..."
                  className="flex-1 rounded-full border border-white/15 bg-zinc-900 px-3 py-1.5 text-[11px] text-white focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-black hover:bg-emerald-400"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>

              {/* iPhone Home Indicator */}
              <div className="flex justify-center bg-zinc-950 pb-2 pt-1">
                <div className="h-1 w-24 rounded-full bg-zinc-700" />
              </div>
            </div>
          </div>

          {/* PHONE 2: NEARBY DEALER */}
          <div className="relative mx-auto flex w-[300px] flex-col rounded-[3rem] border-[8px] border-zinc-800 bg-black shadow-2xl ring-1 ring-white/15">
            {/* Side hardware buttons */}
            <div className="absolute -left-[11px] top-24 h-8 w-[3px] rounded-l bg-zinc-700" />
            <div className="absolute -left-[11px] top-36 h-12 w-[3px] rounded-l bg-zinc-700" />
            <div className="absolute -right-[11px] top-28 h-14 w-[3px] rounded-r bg-zinc-700" />

            <div className="flex flex-col overflow-hidden rounded-[2.45rem] bg-black">
              {/* Dynamic Island + Status Bar */}
              <div className="flex items-center justify-between bg-zinc-950 px-5 pb-2 pt-3 text-[10px] font-semibold text-zinc-200">
                <span>9:41</span>
                <div className="h-5 w-22 rounded-full bg-black ring-1 ring-zinc-800" />
                <span className="flex items-center gap-1">
                  <Wifi className="h-3 w-3" /> 5G
                </span>
              </div>

              {/* WhatsApp Header */}
              <div className="flex items-center justify-between border-b border-white/10 bg-[#1f2c34] px-3 py-2 text-white">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-400 text-[11px] font-bold text-black">
                    D
                  </div>
                  <div>
                    <div className="text-xs font-bold leading-tight">
                      Nearby Dealer
                    </div>
                    <div className="text-[9px] text-cyan-300">5 km radius</div>
                  </div>
                </div>
                <select
                  value={sellerPhone}
                  onChange={(e) => setSellerPhone(e.target.value)}
                  className="w-28 rounded border border-white/20 bg-black/50 px-1.5 py-0.5 text-[10px] text-white"
                >
                  <option value="+919822002001">Salim Bearings</option>
                  <option value="+919822002002">Mahalaxmi Spares</option>
                </select>
              </div>

              {/* Chat Wallpaper & Bubbles */}
              <div className="flex h-[410px] flex-col gap-2 overflow-y-auto bg-[#0b141a] p-3">
                {sellerMsgs.map((m, i) => (
                  <div
                    key={i}
                    className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-2.5 py-1.5 text-[11px] leading-snug shadow ${
                      m.sender === "user"
                        ? "ml-auto rounded-tr-sm bg-[#005c4b] text-white"
                        : "rounded-tl-sm bg-[#202c33] text-zinc-100"
                    }`}
                  >
                    <div>{m.text}</div>
                    <div className="mt-0.5 flex items-center justify-end gap-1 text-[9px] text-zinc-400">
                      <span>{m.time}</span>
                      {m.sender === "user" && (
                        <CheckCheck className="h-2.5 w-2.5 text-cyan-400" />
                      )}
                    </div>
                  </div>
                ))}
                <div ref={sellerEndRef} />
              </div>

              {/* One-Click Quick Chips */}
              <div className="flex gap-1 overflow-x-auto border-t border-white/10 bg-zinc-950 px-2.5 py-1.5">
                {sellerQuickChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void sendSellerText(chip)}
                    className="shrink-0 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300 hover:bg-cyan-500/20"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Input Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const t = sellerInput;
                  setSellerInput("");
                  void sendSellerText(t);
                }}
                className="flex items-center gap-1.5 bg-zinc-950 px-2.5 pb-2 pt-1"
              >
                <input
                  value={sellerInput}
                  onChange={(e) => setSellerInput(e.target.value)}
                  placeholder="Reply HAA SF-..."
                  className="flex-1 rounded-full border border-white/15 bg-zinc-900 px-3 py-1.5 text-[11px] text-white focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-400 text-black hover:bg-cyan-300"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>

              {/* iPhone Home Indicator */}
              <div className="flex justify-center bg-zinc-950 pb-2 pt-1">
                <div className="h-1 w-24 rounded-full bg-zinc-700" />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
