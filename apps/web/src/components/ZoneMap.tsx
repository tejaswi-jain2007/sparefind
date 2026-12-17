"use client";

import { useState, useEffect } from "react";
import { DEFAULT_ZONES } from "@sparefind/shared";

interface ZoneMapProps {
  className?: string;
}

interface ZonePin {
  code: string;
  name: string;
  lat: number;
  lng: number;
  radiusKm: number;
  orgCount: number;
}

export function ZoneMap({ className }: ZoneMapProps) {
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [zones, setZones] = useState<ZonePin[]>([]);

  useEffect(() => {
    fetch("/api/zones")
      .then((res) => res.json())
      .then((data) => {
        const zonePins: ZonePin[] = data.zones?.map((z: any) => ({
          code: z.code,
          name: z.name,
          lat: Number(z.latitude),
          lng: Number(z.longitude),
          radiusKm: Number(z.radiusKm),
          orgCount: z._count?.organizations || 0,
        })) || DEFAULT_ZONES.map((z) => ({
          code: z.code,
          name: z.name,
          lat: z.latitude,
          lng: z.longitude,
          radiusKm: Number(z.radiusKm),
          orgCount: 0,
        }));
        setZones(zonePins);
      })
      .catch(() => {
        setZones(
          DEFAULT_ZONES.map((z) => ({
            code: z.code,
            name: z.name,
            lat: z.latitude,
            lng: z.longitude,
            radiusKm: Number(z.radiusKm),
            orgCount: 0,
          }))
        );
      });
  }, []);

  const zoneColors: Record<string, string> = {
    "MIDC-HINGNA": "bg-blue-500",
    "MIDC-BUTIBORI": "bg-purple-500",
    "MIHAN-SEZ": "bg-orange-500",
  };

  return (
    <div className={`bg-zinc-900 border border-white/10 rounded-2xl p-6 mb-6 shadow-lg ${className ?? ""}`}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center">
            <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 className="font-semibold text-zinc-100">Industrial Zone Map</h3>
        </div>
        <p className="text-xs text-zinc-400">5 km radius coverage • Click a zone for nearby suppliers</p>
      </div>

      <div className="relative aspect-[4/3] bg-zinc-950 rounded-xl overflow-hidden mb-4">
        {/* Simple SVG map representation */}
        <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          {/* Zone circles */}
          {zones.map((zone) => {
            const color = zoneColors[zone.code] || "bg-cyan-500";
            const isSelected = selectedZone === zone.code;
            // Scale lat/lng to 0-100 viewbox (rough Nagpur bounds)
            const x = 20 + ((zone.lng - 78.8) / 0.5) * 60;
            const y = 80 - ((zone.lat - 20.9) / 0.4) * 60;
            const r = Number(zone.radiusKm) * 3;

            return (
              <g key={zone.code}>
                <circle
                  cx={x}
                  cy={y}
                  r={r}
                  fill={color.replace("bg-", "") === "blue-500" ? "#3b82f6" : color.replace("bg-", "") === "purple-500" ? "#a855f7" : "#f97316"}
                  fillOpacity={isSelected ? 0.3 : 0.15}
                  stroke={color.replace("bg-", "") === "blue-500" ? "#3b82f6" : color.replace("bg-", "") === "purple-500" ? "#a855f7" : "#f97316"}
                  strokeWidth={isSelected ? 3 : 2}
                  cursor="pointer"
                  onClick={() => setSelectedZone(zone.code)}
                />
                <circle cx={x} cy={y} r={3} fill="#ffffff" />
                <text
                  x={x}
                  y={y - r - 8}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  {zone.code}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Selected zone overlay */}
        {selectedZone && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="bg-black/60 backdrop-blur-sm p-4 rounded-xl border border-white/20 pointer-events-auto">
              <h4 className="font-bold text-zinc-100 mb-1">
                {zones.find((z) => z.code === selectedZone)?.name || selectedZone}
              </h4>
              <p className="text-sm text-zinc-400">
                {zones.find((z) => z.code === selectedZone)?.orgCount || 0} verified suppliers in zone
              </p>
              <button
                onClick={() => setSelectedZone(null)}
                className="mt-3 text-xs text-cyan-400 underline hover:text-cyan-300"
              >
                View suppliers in this zone →
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {zones.map((zone) => {
          const color = zoneColors[zone.code] || "bg-cyan-500";
          const isSelected = selectedZone === zone.code;
          return (
            <button
              key={zone.code}
              onClick={() => setSelectedZone(zone.code)}
              className={`flex items-center justify-between p-3 rounded-lg border transition-all ${
                isSelected
                  ? "border-cyan-400 bg-cyan-500/10"
                  : "border-white/10 hover:border-white/20 bg-zinc-950/50"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`w-3 h-3 rounded-full ${color}`}></span>
                <span className="font-medium text-zinc-200 text-sm">{zone.name}</span>
              </div>
              <span className={`text-xs font-mono ${isSelected ? "text-cyan-400" : "text-zinc-500"}`}>
                {zone.orgCount} orgs
              </span>
            </button>
          );
        })}
      </div>

      {!selectedZone && (
        <p className="text-xs text-zinc-500 text-center mt-3">
          Select a zone to see nearby verified suppliers and request parts within 5 km.
        </p>
      )}
    </div>
  );
}
