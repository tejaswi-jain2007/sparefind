"use client";

import { useState, useCallback } from "react";

export interface OCRInventoryItem {
  id: string;
  partNumber: string;
  name: string;
  quantity: number;
  status: string;
  ocrConfidence: number;
}

interface OCRUploadProps {
  onItemsParsed: (items: OCRInventoryItem[]) => void;
  className?: string;
}

export function OCRUpload({ onItemsParsed, className }: OCRUploadProps) {
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [parsedItems, setParsedItems] = useState<OCRInventoryItem[]>([]);
  const [engine, setEngine] = useState<"groq-vision" | "tesseract" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleImageSelected = useCallback(
    async (uri: string) => {
      setImageUri(uri);
      setError(null);
      setParsedItems([]);
      setIsProcessing(true);

      try {
        // Convert image to base64
        const response = await fetch(uri);
        const blob = await response.blob();
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });

        const mime = blob.type || "image/jpeg";

        const res = await fetch("/api/inventory/ocr-upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64: base64, imageMime: mime }),
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "OCR processing failed");
        }

        const data = await res.json();
        setEngine(data.engine || "tesseract");
        setParsedItems(data.parsedItems || []);
        onItemsParsed(data.createdInventory || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "OCR failed");
      } finally {
        setIsProcessing(false);
      }
    },
    [onItemsParsed]
  );

  const handleRetry = () => {
    setImageUri(null);
    setParsedItems([]);
    setError(null);
  };

  return (
    <div className={`bg-zinc-900 border border-white/10 rounded-2xl p-6 mb-4 shadow-lg ${className ?? ""}`}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-lg bg-cyan-500/20 flex items-center justify-center">
          <svg className="w-5 h-5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
        <h3 className="font-semibold text-zinc-100">Photo-to-Stock (OCR)</h3>
        <span className="ml-auto text-xs text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 px-2 py-1 rounded">
          {engine === "groq-vision"
            ? "Groq Vision AI"
            : engine === "tesseract"
            ? "Tesseract Fallback"
            : "Groq Vision + OCR"}
        </span>
      </div>

      <p className="text-sm text-zinc-400 mb-4">
        Snap a photo of your handwritten stock register, parts shelf, or invoice.
        SpareFind will read the part numbers and quantities and add them to your inventory.
      </p>

      {!imageUri ? (
        <>
          <div className="aspect-video bg-zinc-950 rounded-xl border-2 border-dashed border-white/20 flex items-center justify-center mb-4 relative overflow-hidden">
            <button
              onClick={() => {
                // Trigger file input
                const input = document.getElementById("ocr-file-input") as HTMLInputElement | null;
                input?.click();
              }}
              className="w-full h-full flex flex-col items-center justify-center hover:bg-white/5 transition-colors"
            >
              <input
                id="ocr-file-input"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const url = URL.createObjectURL(file);
                  handleImageSelected(url);
                }}
              />
              <div className="w-12 h-12 rounded-full bg-cyan-500/10 flex items-center justify-center mb-2">
                <svg className="w-6 h-6 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <span className="text-zinc-300 text-sm font-medium">Upload Stock Photo</span>
              <span className="text-xs text-zinc-500 mt-1">JPG, PNG, WebP</span>
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="relative aspect-video bg-zinc-950 rounded-xl overflow-hidden mb-4">
            <img src={imageUri} alt="OCR source" className="w-full h-full object-cover" />
            <button
              onClick={handleRetry}
              className="absolute top-2 right-2 bg-red-600/90 text-white rounded-full w-8 h-8 flex items-center justify-center"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {isProcessing ? (
            <div className="flex flex-col items-center justify-center py-4">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500 mb-2"></div>
              <p className="text-zinc-400 text-sm">Running OCR on part numbers...</p>
            </div>
          ) : null}

          {error ? (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 mb-4">
              <p className="text-sm text-red-400">{error}</p>
              <button
                onClick={handleRetry}
                className="mt-2 text-xs text-red-400 underline"
              >
                Try again
              </button>
            </div>
          ) : null}

          {parsedItems.length > 0 && (
            <div className="bg-zinc-950/50 border border-white/10 rounded-lg p-4 mb-4">
              <h4 className="font-semibold text-zinc-100 mb-3">Detected Parts</h4>
              <div className="space-y-2">
                {parsedItems.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-white/5 rounded">
                    <div className="flex-1">
                      <p className="text-sm font-mono text-cyan-300">{item.partNumber}</p>
                      <p className="text-xs text-zinc-400">{item.name}</p>
                    </div>
                    <span className="text-xs text-zinc-500">
                      Qty: {item.quantity} • {(item.ocrConfidence * 100).toFixed(0)}% match
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-zinc-500 mt-2">
                Review above. Items with low confidence may need manual correction.
              </p>
            </div>
          )}

          {!isProcessing && !error && parsedItems.length === 0 && imageUri && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 mb-4">
              <p className="text-sm text-amber-400">
                No part numbers detected. Try a clearer photo or enter manually.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
