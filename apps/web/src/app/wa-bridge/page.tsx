"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRightLeft,
  CheckCheck,
  QrCode,
  Radar,
  RotateCcw,
  Send,
  Wifi,
  Zap,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useLang } from "@/lib/i18n";
import { GeneratorPreloader } from "@/components/three/GeneratorPreloader";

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
  const [relayDirection, setRelayDirection] = useState<
    "idle" | "to_sellers" | "to_buyer"
  >("idle");
  const [buyerTyping, setBuyerTyping] = useState(false);
  const [sellerTyping, setSellerTyping] = useState(false);
  const [mobileTab, setMobileTab] = useState<"buyer" | "seller">("buyer");
  const [sellerUnread, setSellerUnread] = useState(0);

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
  }, [buyerMsgs, buyerTyping]);

  useEffect(() => {
    sellerEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [sellerMsgs, sellerTyping]);

  useEffect(() => {
    fetch("/api/wa/status")
      .then((r) => r.json())
      .then((data) => setWaStatus(data.baileys ?? "offline"))
      .catch(() => setWaStatus("offline"));
  }, []);

  async function sendBuyerText(text: string) {
    if (!text.trim()) return;
    setBuyerMsgs((prev) => [
      ...prev,
      { sender: "user", text, time: nowTime() },
    ]);
    setBuyerTyping(true);

    const res = await fetch("/api/wa/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from: buyerPhone, text }),
    });
    const data = await res.json();
    setBuyerTyping(false);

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
      setRelayDirection("to_sellers");
      setSellerUnread((u) => u + data.broadcast.dispatched.length);
      setBroadcastCount((c) => c + data.broadcast.dispatched.length);
      const alerts: ChatMsg[] = data.broadcast.dispatched.map(
        (d: { sellerName: string; distanceKm: number; message: string }) => ({
          sender: "bot" as const,
          text: `📡 Alert to ${d.sellerName} (${d.distanceKm} km):\n${d.message}`,
          time: nowTime(),
        })
      );
      setSellerMsgs((prev) => [...prev, ...alerts]);
      setTimeout(() => setRelayDirection("idle"), 2200);
    }
  }

  async function sendSellerText(text: string) {
    if (!text.trim()) return;
    setSellerMsgs((prev) => [
      ...prev,
      { sender: "user", text, time: nowTime() },
    ]);
    setSellerTyping(true);

    const res = await fetch("/api/wa/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from: sellerPhone, text }),
    });
    const data = await res.json();
    setSellerTyping(false);

    if (data.reply) {
      setSellerMsgs((prev) => [
        ...prev,
        { sender: "bot", text: data.reply, time: nowTime() },
      ]);
    }
    if (data.buyerNotified?.message) {
      setRelayDirection("to_buyer");
      setBuyerMsgs((prev) => [
        ...prev,
        { sender: "bot", text: data.buyerNotified.message, time: nowTime() },
      ]);
      setTimeout(() => setRelayDirection("idle"), 2200);
    }
  }

  function resetDemo() {
    setLastRequestNum(null);
    setBroadcastCount(0);
    setRelayDirection("idle");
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
    <div className="min-h-screen bg-transparent text-zinc-100">
      <GeneratorPreloader />
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Simulator Header */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/15 bg-zinc-950/90 p-5 backdrop-blur-md sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <ArrowRightLeft className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-white sm:text-2xl">
                {t.waPage.title}
              </h1>
              <p className="text-xs text-zinc-400">{t.waPage.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/wa-login"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black px-3.5 py-2 text-xs font-semibold text-white hover:border-emerald-400"
            >
              <QrCode className="h-4 w-4 text-emerald-400" />
              WA Login ({waStatus})
            </Link>
            <button
              onClick={resetDemo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:border-cyan-400 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>

        {/* Telemetry Strip */}
        <div className="mt-4 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-white/10 bg-zinc-950/85 p-3.5 backdrop-blur-md">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
              <Radar className="h-3.5 w-3.5 text-cyan-400" />
              {t.waPage.radiusLabel}
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-white">
              5.0 km
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-zinc-950/85 p-3.5 backdrop-blur-md">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
              <Zap className="h-3.5 w-3.5 text-emerald-400" />
              {t.waPage.latestReqLabel}
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-emerald-400">
              {lastRequestNum ?? "—"}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-zinc-950/85 p-3.5 backdrop-blur-md">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
              <Send className="h-3.5 w-3.5 text-cyan-400" />
              {t.waPage.alertsSentLabel}
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-white">
              {broadcastCount}
            </div>
          </div>
        </div>

        {/* Mobile Phone Switcher Tabs (< lg) */}
        <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-zinc-950 p-1.5 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab("buyer")}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              mobileTab === "buyer"
                ? "bg-emerald-400 text-black"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Needy Buyer Phone
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileTab("seller");
              setSellerUnread(0);
            }}
            className={`relative rounded-xl py-2 text-xs font-bold transition ${
              mobileTab === "seller"
                ? "bg-cyan-400 text-black"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            Dealer Phone
            {sellerUnread > 0 && mobileTab !== "seller" && (
              <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] text-white">
                {sellerUnread}
              </span>
            )}
          </button>
        </div>

        {/* Dual Slim iPhone 15 Pro Simulators + Animated 5km Relay */}
        <div className="mt-6 flex flex-col items-center justify-center gap-6 lg:mt-8 lg:flex-row lg:items-center lg:gap-4">
          {/* PHONE 1: BUYER */}
          <div
            className={`relative w-full max-w-[300px] shrink-0 flex-col rounded-[3rem] border-[8px] border-zinc-800 bg-black shadow-2xl ring-1 ring-white/15 ${
              mobileTab === "buyer" ? "flex" : "hidden lg:flex"
            }`}
          >
            <div className="absolute -left-[11px] top-24 h-8 w-[3px] rounded-l bg-zinc-700" />
            <div className="absolute -left-[11px] top-36 h-12 w-[3px] rounded-l bg-zinc-700" />
            <div className="absolute -right-[11px] top-28 h-14 w-[3px] rounded-r bg-zinc-700" />

            <div className="flex flex-col overflow-hidden rounded-[2.45rem] bg-black">
              <div className="flex items-center justify-between bg-zinc-950 px-5 pb-2 pt-3 text-[10px] font-semibold text-zinc-200">
                <span>9:41</span>
                <div className="h-5 w-22 rounded-full bg-black ring-1 ring-zinc-800" />
                <span className="flex items-center gap-1">
                  <Wifi className="h-3 w-3" /> 5G
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-white/10 bg-[#075e54]/90 px-3 py-2 text-white">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-400 text-[11px] font-bold text-black">
                    B
                  </div>
                  <div>
                    <div className="text-xs font-bold leading-tight">
                      Needy Buyer
                    </div>
                    <div className="text-[9px] text-emerald-200">
                      {buyerTyping ? "typing..." : "online"}
                    </div>
                  </div>
                </div>
                <input
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  className="w-26 rounded border border-white/20 bg-black/40 px-1.5 py-0.5 text-[10px] text-white"
                />
              </div>

              <div className="flex h-[410px] flex-col gap-2 overflow-y-auto bg-[#0b141a] p-3">
                {buyerMsgs.map((m, i) => (
                  <div
                    key={i}
                    className={`animate-msg-pop max-w-[88%] whitespace-pre-wrap rounded-2xl px-2.5 py-1.5 text-[11px] leading-snug shadow ${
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
                {buyerTyping && (
                  <div className="animate-msg-pop w-14 rounded-2xl bg-[#202c33] px-3 py-2 text-[11px] text-zinc-400">
                    •••
                  </div>
                )}
                <div ref={buyerEndRef} />
              </div>

              <div className="flex gap-1 overflow-x-auto border-t border-white/10 bg-zinc-950 px-2.5 py-1.5">
                {buyerQuickChips.map((chip, idx) => (
                  <button
                    key={`${chip}-${idx}`}
                    type="button"
                    onClick={() => void sendBuyerText(chip)}
                    className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300 transition hover:scale-105 hover:bg-emerald-500/20"
                  >
                    {chip}
                  </button>
                ))}
              </div>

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

              <div className="flex justify-center bg-zinc-950 pb-2 pt-1">
                <div className="h-1 w-24 rounded-full bg-zinc-700" />
              </div>
            </div>
          </div>

          {/* CENTER ANIMATED 5KM BRIDGE RELAY */}
          <div className="flex flex-col items-center justify-center px-2 py-3 text-center">
            <div
              className={`relative flex h-16 w-16 items-center justify-center rounded-full border transition-all duration-300 ${
                relayDirection !== "idle"
                  ? "scale-110 border-emerald-400 bg-emerald-500/20 shadow-lg shadow-emerald-500/30"
                  : "border-white/15 bg-zinc-950/90"
              }`}
            >
              <Radar
                className={`h-7 w-7 ${
                  relayDirection !== "idle"
                    ? "animate-spin text-emerald-400"
                    : "text-cyan-400"
                }`}
              />
            </div>

            <div className="mt-3 flex h-6 items-center justify-center">
              {relayDirection === "to_sellers" && (
                <span className="animate-pulse-travel font-mono text-[11px] font-bold text-emerald-400">
                  5km Alert ━━▶
                </span>
              )}
              {relayDirection === "to_buyer" && (
                <span className="animate-pulse-travel font-mono text-[11px] font-bold text-cyan-400">
                  ◀━━ Contact &amp; Map
                </span>
              )}
              {relayDirection === "idle" && (
                <span className="font-mono text-[10px] tracking-widest text-zinc-500">
                  5KM BRIDGE
                </span>
              )}
            </div>
          </div>

          {/* PHONE 2: NEARBY DEALER */}
          <div
            className={`relative w-full max-w-[300px] shrink-0 flex-col rounded-[3rem] border-[8px] border-zinc-800 bg-black shadow-2xl ring-1 ring-white/15 ${
              mobileTab === "seller" ? "flex" : "hidden lg:flex"
            }`}
          >
            <div className="absolute -left-[11px] top-24 h-8 w-[3px] rounded-l bg-zinc-700" />
            <div className="absolute -left-[11px] top-36 h-12 w-[3px] rounded-l bg-zinc-700" />
            <div className="absolute -right-[11px] top-28 h-14 w-[3px] rounded-r bg-zinc-700" />

            <div className="flex flex-col overflow-hidden rounded-[2.45rem] bg-black">
              <div className="flex items-center justify-between bg-zinc-950 px-5 pb-2 pt-3 text-[10px] font-semibold text-zinc-200">
                <span>9:41</span>
                <div className="h-5 w-22 rounded-full bg-black ring-1 ring-zinc-800" />
                <span className="flex items-center gap-1">
                  <Wifi className="h-3 w-3" /> 5G
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-white/10 bg-[#1f2c34] px-3 py-2 text-white">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-400 text-[11px] font-bold text-black">
                    D
                  </div>
                  <div>
                    <div className="text-xs font-bold leading-tight">
                      Nearby Dealer
                    </div>
                    <div className="text-[9px] text-cyan-300">
                      {sellerTyping ? "typing..." : "5 km radius"}
                    </div>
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

              <div className="flex h-[410px] flex-col gap-2 overflow-y-auto bg-[#0b141a] p-3">
                {sellerMsgs.map((m, i) => (
                  <div
                    key={i}
                    className={`animate-msg-pop max-w-[88%] whitespace-pre-wrap rounded-2xl px-2.5 py-1.5 text-[11px] leading-snug shadow ${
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
                {sellerTyping && (
                  <div className="animate-msg-pop w-14 rounded-2xl bg-[#202c33] px-3 py-2 text-[11px] text-zinc-400">
                    •••
                  </div>
                )}
                <div ref={sellerEndRef} />
              </div>

              <div className="flex gap-1 overflow-x-auto border-t border-white/10 bg-zinc-950 px-2.5 py-1.5">
                {sellerQuickChips.map((chip, idx) => (
                  <button
                    key={`${chip}-${idx}`}
                    type="button"
                    onClick={() => void sendSellerText(chip)}
                    className="shrink-0 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300 transition hover:scale-105 hover:bg-cyan-500/20"
                  >
                    {chip}
                  </button>
                ))}
              </div>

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
