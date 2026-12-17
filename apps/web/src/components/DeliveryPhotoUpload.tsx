"use client";

import { useState } from "react";

interface DeliveryPhotoUploadProps {
  orderId: string;
  onDeliveryConfirmed?: () => void;
  className?: string;
}

export function DeliveryPhotoUpload({
  orderId,
  onDeliveryConfirmed,
  className,
}: DeliveryPhotoUploadProps) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [meetPoint, setMeetPoint] = useState<{ lat: number; lng: number } | null>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setStatus("uploading");

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const mime = file.type;

      const res = await fetch("/api/inventory/ocr-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, imageMime: mime }),
      });

      if (!res.ok) throw new Error("Upload failed");

      const url = URL.createObjectURL(file);
      setPhotoUrl(url);
      setStatus("success");
    } catch (err) {
      setStatus("error");
      console.error("Upload error:", err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleConfirmDelivery = async () => {
    if (!photoUrl) return;

    setIsUploading(true);

    try {
      const res = await fetch(`/api/orders/${orderId}/delivery-photo`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryPhotoUrl: photoUrl,
          meetPointLat: meetPoint?.lat ?? null,
          meetPointLng: meetPoint?.lng ?? null,
          deliveryStatus: "DELIVERED",
        }),
      });

      if (!res.ok) throw new Error("Delivery confirmation failed");

      onDeliveryConfirmed?.();
    } catch (err) {
      setStatus("error");
      console.error("Delivery confirm error:", err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleMeetPoint = (lat: number, lng: number) => {
    setMeetPoint({ lat, lng });
  };

  return (
    <div className={`bg-zinc-900 border border-white/10 rounded-2xl p-6 mb-4 shadow-lg ${className ?? ""}`}>
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
          <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h3 className="font-semibold text-zinc-100">Photo-on-Delivery</h3>
      </div>

      {status === "success" && photoUrl && !meetPoint && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 mb-4">
          <h4 className="font-bold text-emerald-400 mb-2">Photo Captured</h4>
          <p className="text-sm text-zinc-400 mb-3">
            Delivery photo captured. Confirm meet-up location to complete delivery.
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => handleMeetPoint(21.0175, 78.9456)}
              className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm rounded-lg transition-colors"
            >
              Set Meet Point: MIDC Hingna Center
            </button>
            <button
              onClick={() => handleMeetPoint(20.9225, 78.9985)}
              className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm rounded-lg transition-colors"
            >
              Set Meet Point: Butibori MIDC Center
            </button>
          </div>
        </div>
      )}

      {status === "success" && meetPoint && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 mb-4">
          <h4 className="font-bold text-emerald-400 mb-2">Delivery Ready to Confirm</h4>
          <p className="text-sm text-zinc-400 mb-3">
            Photo captured • Meet point set • Ready for buyer confirmation
          </p>
          <button
            onClick={handleConfirmDelivery}
            disabled={isUploading}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-colors disabled:opacity-70"
          >
            {isUploading ? "Confirming Delivery..." : "Confirm Delivery Complete"}
          </button>
        </div>
      )}

      {status === "error" && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-4">
          <p className="text-sm text-red-400">Upload failed. Please try again.</p>
        </div>
      )}

      {status === "idle" && (
        <>
          <p className="text-sm text-zinc-400 mb-4">
            Supplier: Upload a photo of the delivered part to complete the order.
            This creates proof-of-delivery and triggers payment release.
          </p>
          <div className="aspect-video bg-zinc-950 rounded-xl border-2 border-dashed border-white/20 flex items-center justify-center mb-4 relative overflow-hidden">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              id="delivery-photo-input"
              onChange={handleFileSelect}
            />
            <button
              onClick={() => {
                const input = document.getElementById("delivery-photo-input") as HTMLInputElement | null;
                input?.click();
              }}
              className="w-full h-full flex flex-col items-center justify-center hover:bg-white/5 transition-colors"
            >
              <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center mb-2">
                <svg className="w-6 h-6 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <span className="text-zinc-300 text-sm font-medium">Upload Delivery Photo</span>
              <span className="text-xs text-zinc-500 mt-1">Proof of delivery required</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
