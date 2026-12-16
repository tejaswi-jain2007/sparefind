"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Navigation, Search } from "lucide-react";
import "leaflet/dist/leaflet.css";
import type L from "leaflet";

interface OsmLocationPickerProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number, address?: string) => void;
  label?: string;
}

export function OsmLocationPicker({
  latitude,
  longitude,
  onChange,
  label = "Pin Exact Location (OpenStreetMap)",
}: OsmLocationPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    let active = true;
    const container = mapContainerRef.current;
    if (!container) return;

    void import("leaflet").then((leaflet) => {
      if (!active || !container || mapRef.current) return;
      const LMod = leaflet.default;

      const map = LMod.map(container, {
        center: [latitude, longitude],
        zoom: 13,
      });

      LMod.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      const pinIcon = LMod.divIcon({
        className: "",
        html: `<div style="width:20px;height:20px;border-radius:9999px;background:#10b981;border:3px solid #fff;box-shadow:0 0 12px rgba(16,185,129,0.9);"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });

      const marker = LMod.marker([latitude, longitude], {
        icon: pinIcon,
        draggable: true,
      }).addTo(map);

      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });

      map.on("click", (e: L.LeafletMouseEvent) => {
        marker.setLatLng(e.latlng);
        onChange(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      });

      mapRef.current = map;
      markerRef.current = marker;
    });

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapRef.current.setView([latitude, longitude], mapRef.current.getZoom());
    }
  }, [latitude, longitude]);

  function handleUseGps() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      onChange(lat, lng);
    });
  }

  async function handleSearch() {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          searchQuery.trim()
        )}`
      );
      const results = (await res.json()) as Array<{
        lat: string;
        lon: string;
        display_name: string;
      }>;
      if (results[0]) {
        const lat = Number(Number(results[0].lat).toFixed(6));
        const lng = Number(Number(results[0].lon).toFixed(6));
        onChange(lat, lng, results[0].display_name);
      }
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="rounded-2xl border border-white/15 bg-black/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
          <MapPin className="h-3.5 w-3.5 text-emerald-400" />
          {label}
        </span>
        <button
          type="button"
          onClick={handleUseGps}
          className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-400/20"
        >
          <Navigation className="h-3 w-3" /> Use GPS
        </button>
      </div>

      {/* OSM Nominatim Search */}
      <div className="mt-2.5 flex gap-1.5">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void handleSearch();
            }
          }}
          placeholder="Search area on OpenStreetMap (e.g. Pithampur, Butibori)..."
          className="flex-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs"
        />
        <button
          type="button"
          onClick={() => void handleSearch()}
          disabled={searching}
          className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
        >
          <Search className="h-3.5 w-3.5" />
          {searching ? "..." : "Find"}
        </button>
      </div>

      {/* Interactive Leaflet Map */}
      <div
        ref={mapContainerRef}
        className="mt-2.5 h-52 w-full overflow-hidden rounded-xl border border-white/10"
      />

      <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-zinc-400">
        <span>Click map or drag green pin</span>
        <span>
          {latitude}, {longitude}
        </span>
      </div>
    </div>
  );
}
