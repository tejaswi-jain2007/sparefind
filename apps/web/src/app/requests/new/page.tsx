"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Trash2,
  ImagePlus,
  AlertTriangle,
  Sparkles,
  Mic,
  Square,
  Camera,
  GitCompareArrows,
  Loader2,
} from "lucide-react";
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

  // Groq AI Multimodal Triage state
  const [aiBusy, setAiBusy] = useState<"vision" | "voice" | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [voiceTranscript, setVoiceTranscript] = useState<{
    transcript: string;
    detectedLanguage: string;
    latencyMs: number;
  } | null>(null);
  const [visionSummary, setVisionSummary] = useState<{
    partNumber: string;
    partName: string;
    brand?: string | null;
    specs?: string | null;
    equivalents: string[];
    confidence: number;
    reasoning: string;
    latencyMs: number;
  } | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);

  const [eqLoadingIdx, setEqLoadingIdx] = useState<number | null>(null);
  const [eqResults, setEqResults] = useState<
    Record<
      number,
      {
        equivalents: Array<{
          partNumber: string;
          brand: string;
          matchReason: string;
          compatibilityScore: number;
        }>;
        nearbyStock: Array<{
          inventoryId: string;
          partNumber: string;
          sellerName: string;
          distanceKm: number;
          quantity: number;
          unitPrice: number | null;
        }>;
        latencyMs: number;
      }
    >
  >({});

  async function handleSnapToPart(file: File) {
    setError(null);
    setAiNotice(null);
    setAiBusy("vision");
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result).split(",")[1] || "");
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const res = await fetch("/api/ai/identify-part", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          imageMime: file.type || "image/jpeg",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Vision identification failed");
        return;
      }

      const r = data.result;
      setVisionSummary(r);
      if (r.machineHint && !machineName.trim()) {
        setMachineName(r.machineHint);
      }
      setItems((prev) => {
        const next = [...prev];
        const targetIdx = next.findIndex((it) => !it.rawPartNumber.trim());
        const idx = targetIdx >= 0 ? targetIdx : 0;
        next[idx] = {
          ...next[idx],
          rawPartNumber: r.partNumber !== "UNKNOWN" ? r.partNumber : next[idx].rawPartNumber,
          description: [r.partName, r.brand, r.specs].filter(Boolean).join(" · "),
        };
        return next;
      });
      setAiNotice(
        `Groq Vision identified "${r.partName}" in ${r.latencyMs}ms (${Math.round(r.confidence * 100)}% confidence).`
      );
    } catch {
      setError("Network error while running Snap-to-Part AI");
    } finally {
      setAiBusy(null);
    }
  }

  async function toggleVoiceRecording() {
    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    setError(null);
    setAiNotice(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (blob.size === 0) return;
        setAiBusy("voice");
        try {
          const fd = new FormData();
          fd.append("audio", blob, "voice-sos.webm");
          const res = await fetch("/api/ai/voice-sos", {
            method: "POST",
            body: fd,
          });
          const data = await res.json();
          if (!res.ok) {
            setError(data.error ?? "Voice SOS failed");
            return;
          }
          const r = data.result;
          setVoiceTranscript({
            transcript: r.transcript,
            detectedLanguage: r.detectedLanguage,
            latencyMs: r.latencyMs,
          });
          if (r.machineName) setMachineName(r.machineName);
          if (r.urgency) setUrgency(r.urgency);
          if (r.urgency === "BREAKDOWN") setSosMode(true);
          if (r.deliveryAddress && !deliveryAddress.trim()) {
            setDeliveryAddress(r.deliveryAddress);
          }
          if (Array.isArray(r.items) && r.items.length > 0) {
            setItems(
              r.items.map(
                (it: {
                  rawPartNumber: string;
                  description: string;
                  quantity: number;
                }) => ({
                  rawPartNumber: it.rawPartNumber,
                  description: it.description || it.rawPartNumber,
                  quantity: it.quantity || 1,
                  photoUrl: null,
                })
              )
            );
          }
          setAiNotice(
            `Groq Whisper + LLM parsed voice note (${r.detectedLanguage}) in ${r.latencyMs}ms.`
          );
        } catch {
          setError("Network error while processing Voice SOS");
        } finally {
          setAiBusy(null);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setError("Microphone permission denied or unavailable.");
    }
  }

  async function handleCheckEquivalents(idx: number) {
    const item = items[idx];
    if (!item?.rawPartNumber.trim()) {
      setError("Enter a part number first to find AI equivalents.");
      return;
    }
    setError(null);
    setEqLoadingIdx(idx);
    try {
      const res = await fetch("/api/ai/equivalents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawPartNumber: item.rawPartNumber,
          description: item.description,
          machineName,
          latitude,
          longitude,
          radiusKm: 25,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to fetch AI equivalents");
        return;
      }
      setEqResults((prev) => ({ ...prev, [idx]: data }));
    } catch {
      setError("Network error while checking equivalents");
    } finally {
      setEqLoadingIdx(null);
    }
  }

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

          {aiNotice && (
            <div className="mt-4 rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3 text-xs text-cyan-200 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cyan-400 shrink-0" />
              <span>{aiNotice}</span>
            </div>
          )}

          {!createdReq && (
            <div className="mt-5 rounded-xl border border-cyan-500/25 bg-gradient-to-br from-cyan-950/40 via-zinc-900/70 to-zinc-950 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-cyan-400" />
                  <span className="text-sm font-semibold text-white">
                    Groq AI Multimodal Triage
                  </span>
                  <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                    Vision + Whisper
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  Auto-fill from a broken part photo or Hindi/Marathi/English voice note
                </span>
              </div>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-zinc-900/90 px-3 py-2.5 text-xs font-semibold text-slate-100 hover:border-cyan-400/50 hover:bg-zinc-900">
                  {aiBusy === "vision" ? (
                    <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                  ) : (
                    <Camera className="h-4 w-4 text-cyan-400" />
                  )}
                  {aiBusy === "vision"
                    ? "Identifying Part..."
                    : "Snap-to-Part (Photo AI)"}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    disabled={aiBusy !== null}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleSnapToPart(f);
                    }}
                  />
                </label>

                <button
                  type="button"
                  onClick={toggleVoiceRecording}
                  disabled={aiBusy === "vision" || aiBusy === "voice"}
                  className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${
                    isRecording
                      ? "border-red-500 bg-red-500/20 text-red-200 animate-pulse"
                      : "border-white/15 bg-zinc-900/90 text-slate-100 hover:border-cyan-400/50 hover:bg-zinc-900"
                  }`}
                >
                  {aiBusy === "voice" ? (
                    <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                  ) : isRecording ? (
                    <Square className="h-4 w-4 text-red-400" />
                  ) : (
                    <Mic className="h-4 w-4 text-cyan-400" />
                  )}
                  {aiBusy === "voice"
                    ? "Transcribing & Extracting..."
                    : isRecording
                    ? "Stop Recording SOS"
                    : "Voice SOS (HI / MR / EN)"}
                </button>
              </div>

              {voiceTranscript && (
                <div className="mt-3 rounded-lg border border-white/10 bg-zinc-950/80 p-3 text-xs">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>
                      Transcript ({voiceTranscript.detectedLanguage})
                    </span>
                    <span>{voiceTranscript.latencyMs}ms</span>
                  </div>
                  <p className="mt-1 text-slate-100 italic">
                    &ldquo;{voiceTranscript.transcript}&rdquo;
                  </p>
                </div>
              )}

              {visionSummary && (
                <div className="mt-3 rounded-lg border border-white/10 bg-zinc-950/80 p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-cyan-300">
                      {visionSummary.partName} ({visionSummary.partNumber})
                    </span>
                    <span className="text-slate-400">
                      {Math.round(visionSummary.confidence * 100)}% ·{" "}
                      {visionSummary.latencyMs}ms
                    </span>
                  </div>
                  {visionSummary.reasoning && (
                    <p className="text-slate-300">{visionSummary.reasoning}</p>
                  )}
                  {visionSummary.equivalents.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-slate-400">Equivalents:</span>
                      {visionSummary.equivalents.map((eq) => (
                        <button
                          key={eq}
                          type="button"
                          onClick={() =>
                            setItems((prev) =>
                              prev.map((it, i) =>
                                i === 0 ? { ...it, rawPartNumber: eq } : it
                              )
                            )
                          }
                          className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[11px] text-cyan-200 hover:bg-cyan-500/20"
                        >
                          {eq}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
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

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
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

                        <button
                          type="button"
                          onClick={() => handleCheckEquivalents(idx)}
                          disabled={eqLoadingIdx === idx}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
                        >
                          {eqLoadingIdx === idx ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <GitCompareArrows className="h-3.5 w-3.5" />
                          )}
                          AI Equivalents & Stock
                        </button>
                      </div>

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

                    {eqResults[idx] && (
                      <div className="mt-3 rounded-lg border border-cyan-500/20 bg-zinc-950/80 p-3 text-xs space-y-2">
                        <div className="flex items-center justify-between text-cyan-300 font-semibold">
                          <span>AI Cross-Reference Equivalents</span>
                          <span className="text-[11px] text-slate-400">
                            {eqResults[idx].latencyMs}ms
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {eqResults[idx].equivalents.map((eq) => (
                            <button
                              key={eq.partNumber}
                              type="button"
                              title={eq.matchReason}
                              onClick={() =>
                                setItems((prev) =>
                                  prev.map((it, i) =>
                                    i === idx
                                      ? { ...it, rawPartNumber: eq.partNumber }
                                      : it
                                  )
                                )
                              }
                              className="rounded border border-white/15 bg-zinc-900 px-2 py-1 text-[11px] text-slate-200 hover:border-cyan-400/50"
                            >
                              <span className="font-mono font-semibold text-cyan-300">
                                {eq.partNumber}
                              </span>{" "}
                              ({eq.brand} · {Math.round(eq.compatibilityScore * 100)}%)
                            </button>
                          ))}
                        </div>
                        {eqResults[idx].nearbyStock.length > 0 ? (
                          <div className="pt-1 border-t border-white/10">
                            <div className="text-[11px] font-semibold text-emerald-400 mb-1">
                              In-Stock Equivalent Matches Nearby:
                            </div>
                            <div className="space-y-1">
                              {eqResults[idx].nearbyStock.map((s) => (
                                <div
                                  key={s.inventoryId}
                                  className="flex items-center justify-between text-[11px] text-slate-300"
                                >
                                  <span>
                                    <span className="font-mono text-white">
                                      {s.partNumber}
                                    </span>{" "}
                                    @ {s.sellerName} ({s.distanceKm} km)
                                  </span>
                                  <span className="text-emerald-300">
                                    {s.quantity} pcs
                                    {s.unitPrice ? ` · ₹${s.unitPrice}` : ""}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-400">
                            No verified nearby stock for these equivalents yet — submit SOS to broadcast to 5 km suppliers.
                          </div>
                        )}
                      </div>
                    )}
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
