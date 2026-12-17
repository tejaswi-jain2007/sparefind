"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Upload, Plus, RefreshCw, Package, ImagePlus } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { OCRUpload } from "@/components/OCRUpload";

interface InventoryItem {
  id: string;
  quantity: number;
  condition: string;
  unitPrice: number | null;
  locationInShop: string | null;
  status: string;
  lastConfirmedAt: string;
  freshnessLabel: "CONFIRMED_TODAY" | "RECENT" | "STALE" | "EXPIRED";
  part: {
    id: string;
    partNumber: string;
    name: string;
    brand: string | null;
    category: string;
  };
}

const FRESHNESS_STYLES: Record<InventoryItem["freshnessLabel"], string> = {
  CONFIRMED_TODAY: "bg-emerald-50 text-emerald-700 border-emerald-200",
  RECENT: "bg-sky-50 text-sky-700 border-sky-200",
  STALE: "bg-amber-50 text-amber-800 border-amber-300",
  EXPIRED: "bg-red-50 text-red-700 border-red-200",
};

export default function SellerInventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Manual add form
  const [partNumber, setPartNumber] = useState("");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("5");
  const [condition, setCondition] = useState("NEW");
  const [unitPrice, setUnitPrice] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("Bearing");
  const [locationInShop, setLocationInShop] = useState("");
  const [saving, setSaving] = useState(false);

  // Upload state
  const [uploadResult, setUploadResult] = useState<{
    upsertedCount: number;
    totalRows: number;
    errors: Array<{ row: number; error: string }>;
    duplicatesInFile: Array<{ row: number; partNumber: string }>;
  } | null>(null);

  // OCR upload state
  const [ocrItems, setOcrItems] = useState<Array<{
    id: string;
    partNumber: string;
    name: string;
    quantity: number;
    status: string;
    ocrConfidence: number;
  }>>([]);
  const [showOcr, setShowOcr] = useState(false);

  function handleOcrItemsCreated(items: Array<{
    id: string;
    partNumber: string;
    name: string;
    quantity: number;
    status: string;
    ocrConfidence: number;
  }>) {
    setOcrItems(items);
    setShowOcr(false);
    loadInventory();
  }

  async function loadInventory() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/inventory");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Please sign in as a Seller or Factory");
        return;
      }
      setItems(data.items ?? []);
    } catch {
      setError("Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInventory();
  }, []);

  async function handleManualAdd(e: React.FormEvent, overwriteDuplicate = false) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setBanner(null);
    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partNumber,
          description,
          quantity: Number(quantity),
          condition,
          unitPrice: unitPrice ? Number(unitPrice) : null,
          brand: brand || null,
          category: category || null,
          locationInShop: locationInShop || null,
          overwriteDuplicate,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.duplicate) {
        if (
          window.confirm(
            `${data.error}\n\nDo you want to overwrite the existing stock entry?`
          )
        ) {
          await handleManualAdd(e, true);
        }
        return;
      }
      if (!res.ok) {
        setError(data.error ?? "Failed to add item");
        return;
      }
      setBanner(`Saved ${data.item.part.partNumber} (${data.item.quantity} pcs)`);
      setPartNumber("");
      setDescription("");
      setUnitPrice("");
      setLocationInShop("");
      await loadInventory();
    } finally {
      setSaving(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadResult(null);

    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch("/api/inventory/upload", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Upload failed");
      return;
    }
    setUploadResult(data);
    await loadInventory();
    e.target.value = "";
  }

  async function handleConfirmAll() {
    const res = await fetch("/api/inventory/confirm-all", { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      setBanner(`Confirmed ${data.confirmedCount} in-stock items as fresh today.`);
      await loadInventory();
    }
  }

  async function handleBulkZero() {
    if (selectedIds.size === 0) return;
    const res = await fetch("/api/inventory/bulk-zero", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: Array.from(selectedIds) }),
    });
    if (res.ok) {
      setSelectedIds(new Set());
      setBanner("Selected items marked OUT (quantity 0).");
      await loadInventory();
    }
  }

  async function updateQty(id: string, nextQty: number) {
    const res = await fetch(`/api/inventory/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity: Math.max(0, nextQty), confirmNow: true }),
    });
    if (res.ok) {
      const data = await res.json();
      setItems((prev) => prev.map((it) => (it.id === id ? data.item : it)));
    }
  }

  function downloadSampleCsv() {
    const csv = [
      "part_number,description,quantity,condition,unit_price,brand,category,location_in_shop",
      "SKF 6205-2RS,Deep Groove Ball Bearing 6205-2RS,12,NEW,320,SKF,Bearing,Rack A-1",
      "OMRON E2E-X5ME1,Inductive Proximity Sensor M18,4,NEW,950,OMRON,Sensor,Rack B-2",
      "GATES B-52,Classic V-Belt B52,8,NEW,280,GATES,Belt,Rack C-1",
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sparefind-inventory-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const filtered = items.filter((it) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      it.part.partNumber.toLowerCase().includes(q) ||
      it.part.name.toLowerCase().includes(q) ||
      (it.part.brand ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-transparent text-slate-100">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
              <Package className="h-6 w-6 text-cyan-400" />
              Seller Inventory Portal
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Keep your ready stock fresh so nearby factories can find it in seconds.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={downloadSampleCsv}
              className="rounded-lg border border-white/10 bg-zinc-950/90 text-slate-100 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5"
            >
              Sample CSV
            </button>
            <button
              onClick={handleConfirmAll}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              Confirm All Stock
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error} â€” Sign in as Salim Bearings (<code>9822002001</code>) on{" "}
            <a href="/login" className="underline">
              /login
            </a>
            .
          </div>
        )}

        {banner && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            {banner}
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {/* Manual Entry */}
          <form
            onSubmit={(e) => handleManualAdd(e, false)}
            className="rounded-2xl border border-white/10 bg-zinc-950/90 text-slate-100 p-5 shadow-sm lg:col-span-2"
          >
            <h2 className="flex items-center gap-1.5 text-base font-semibold text-white">
              <Plus className="h-4 w-4 text-cyan-400" />
              Add Part Manually
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <input
                required
                placeholder="Part No (e.g. SKF 6205-2RS)"
                value={partNumber}
                onChange={(e) => setPartNumber(e.target.value)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                required
                type="number"
                min={0}
                placeholder="Qty"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm"
              />
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm"
              >
                <option value="NEW">NEW</option>
                <option value="REFURBISHED">REFURBISHED</option>
                <option value="USED">USED</option>
              </select>
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="Unit Price (â‚¹, optional)"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm"
              />
              <input
                placeholder="Brand (optional)"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm"
              />
              <input
                placeholder="Category (Bearing, Valve...)"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm"
              />
              <input
                placeholder="Rack / Shelf (optional)"
                value={locationInShop}
                onChange={(e) => setLocationInShop(e.target.value)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="mt-4 rounded-lg bg-cyan-400 text-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-300 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save to Stock"}
            </button>
          </form>

          {/* Bulk Excel/CSV Upload */}
          <div className="rounded-2xl border border-white/10 bg-zinc-950/90 text-slate-100 p-5 shadow-sm">
            <h2 className="flex items-center gap-1.5 text-base font-semibold text-white">
              <Upload className="h-4 w-4 text-cyan-400" />
              Upload Excel / CSV
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Supports <code>.xlsx</code>, <code>.xls</code>, <code>.csv</code>.
              Invalid rows are reported by row number.
            </p>
            <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/15 bg-zinc-900/60 p-6 text-center hover:border-cyan-400">
              <Upload className="h-6 w-6 text-slate-400" />
              <span className="mt-2 text-xs font-semibold text-slate-300">
                Choose Excel or CSV file
              </span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            {uploadResult && (
              <div className="mt-3 space-y-1.5 rounded-lg bg-zinc-900/60 p-3 text-xs">
                <div className="font-semibold text-emerald-700">
                  Uploaded {uploadResult.upsertedCount} / {uploadResult.totalRows} rows
                </div>
                {uploadResult.duplicatesInFile.length > 0 && (
                  <div className="text-cyan-300">
                    Duplicates skipped: {uploadResult.duplicatesInFile.length}
                  </div>
                )}
                {uploadResult.errors.length > 0 && (
                  <div className="max-h-24 overflow-y-auto text-red-600">
                    {uploadResult.errors.map((err, i) => (
                      <div key={i}>
                        Row {err.row}: {err.error}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* OCR Photo-to-Stock */}
          <div className="rounded-2xl border border-white/10 bg-zinc-950/90 text-slate-100 p-5 shadow-sm">
            <h2 className="flex items-center gap-1.5 text-base font-semibold text-white">
              <ImagePlus className="h-4 w-4 text-cyan-400" />
              Photo-to-Stock (OCR)
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Snap a photo of your handwritten stock register or parts shelf.
              AI reads part numbers and adds them to inventory.
            </p>
            <button
              onClick={() => setShowOcr(true)}
              className="mt-4 flex w-full items-center justify-center rounded-lg border-2 border-dashed border-cyan-400/50 bg-cyan-500/10 p-4 text-center hover:border-cyan-400 hover:bg-cyan-500/20 transition-colors"
            >
              <ImagePlus className="h-5 w-5 text-cyan-400 mr-2" />
              <span className="text-sm font-semibold text-cyan-300">Upload Stock Photo for OCR</span>
            </button>

            {showOcr && (
              <OCRUpload
                key="ocr-upload"
                onItemsParsed={handleOcrItemsCreated}
                className="mt-4"
              />
            )}

            {ocrItems.length > 0 && (
              <div className="mt-4 rounded-lg bg-emerald-50/20 border border-emerald-500/30 p-3 text-sm">
                <div className="font-semibold text-emerald-400 mb-1">
                  OCR Imported {ocrItems.length} item(s)
                </div>
                <div className="text-xs text-emerald-200">
                  {ocrItems.map((i) => `â€¢ ${i.partNumber} ${i.name} (${i.quantity} pcs)`).join("   ")}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Inventory Table */}
        <div className="mt-8 rounded-2xl border border-white/10 bg-zinc-950/90 text-slate-100 p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <input
              placeholder="Search part number, name, or brand..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm sm:max-w-xs"
            />
            <div className="flex items-center gap-2">
              {selectedIds.size > 0 && (
                <button
                  onClick={handleBulkZero}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Mark {selectedIds.size} as OUT (0)
                </button>
              )}
              <button
                onClick={loadInventory}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>
          </div>

          {loading ? (
            <div className="py-8 text-center text-sm text-slate-400">
              Loading inventory...
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="py-2 pr-2">
                      <input
                        type="checkbox"
                        checked={
                          filtered.length > 0 &&
                          selectedIds.size === filtered.length
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds(new Set(filtered.map((i) => i.id)));
                          } else {
                            setSelectedIds(new Set());
                          }
                        }}
                      />
                    </th>
                    <th className="py-2">Part No</th>
                    <th className="py-2">Description</th>
                    <th className="py-2">Qty</th>
                    <th className="py-2">Price</th>
                    <th className="py-2">Freshness</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filtered.map((item) => (
                    <tr
                      key={item.id}
                      className={
                        item.freshnessLabel === "STALE" ||
                        item.freshnessLabel === "EXPIRED"
                          ? "bg-amber-50/40"
                          : ""
                      }
                    >
                      <td className="py-2.5 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(item.id)}
                          onChange={(e) => {
                            const next = new Set(selectedIds);
                            if (e.target.checked) next.add(item.id);
                            else next.delete(item.id);
                            setSelectedIds(next);
                          }}
                        />
                      </td>
                      <td className="py-2.5 font-mono text-xs font-semibold text-white">
                        {item.part.partNumber}
                      </td>
                      <td className="py-2.5">
                        <div className="font-medium text-slate-100">
                          {item.part.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {item.part.brand ?? "Generic"} Â· {item.part.category}
                          {item.locationInShop ? ` Â· ${item.locationInShop}` : ""}
                        </div>
                      </td>
                      <td className="py-2.5 font-semibold">
                        {item.quantity}{" "}
                        <span className="text-xs font-normal text-slate-400">
                          ({item.status})
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-300">
                        {item.unitPrice !== null ? `â‚¹${item.unitPrice}` : "â€”"}
                      </td>
                      <td className="py-2.5">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            FRESHNESS_STYLES[item.freshnessLabel]
                          }`}
                        >
                          {item.freshnessLabel.replace("_", " ")}
                        </span>
                      </td>
                      <td className="py-2.5">
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => updateQty(item.id, item.quantity + 1)}
                            className="rounded border border-white/10 px-2 py-0.5 text-xs hover:bg-white/10"
                          >
                            +1
                          </button>
                          <button
                            onClick={() => updateQty(item.id, 0)}
                            className="rounded border border-white/10 px-2 py-0.5 text-xs text-red-600 hover:bg-red-50"
                          >
                            Out
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
