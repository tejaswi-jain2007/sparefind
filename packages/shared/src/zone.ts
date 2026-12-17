import { haversineDistanceKm } from "./geo.js";

export type Zone = {
  id: string;
  name: string;
  code: string;
  latitude: number;
  longitude: number;
  radiusKm: number;
  isActive: boolean;
};

/**
 * Check if a lat/lng point falls within a zone's radius.
 */
export function isPointInZone(
  lat: number,
  lng: number,
  zone: Zone
): boolean {
  const distance = haversineDistanceKm(
    zone.latitude,
    zone.longitude,
    lat,
    lng
  );
  return distance <= Number(zone.radiusKm);
}

/**
 * Find all zones that contain a given point.
 */
export function findZonesForPoint(
  lat: number,
  lng: number,
  zones: Zone[]
): Zone[] {
  return zones.filter((zone) => zone.isActive && isPointInZone(lat, lng, zone));
}

/**
 * Calculate the midpoint between two coordinates (for delivery meet point).
 */
export function calculateMidpoint(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): { lat: number; lng: number } {
  return {
    lat: (lat1 + lat2) / 2,
    lng: (lng1 + lng2) / 2,
  };
}

/**
 * Default industrial zones for Nagpur pilot (MIDC, MIHAN).
 */
export const DEFAULT_ZONES: Omit<Zone, "id">[] = [
  {
    name: "MIDC Hingna",
    code: "MIDC-HINGNA",
    latitude: 21.0175,
    longitude: 78.9456,
    radiusKm: 8,
    isActive: true,
  },
  {
    name: "MIDC Butibori",
    code: "MIDC-BUTIBORI",
    latitude: 20.9333,
    longitude: 78.8333,
    radiusKm: 8,
    isActive: true,
  },
  {
    name: "MIHAN SEZ",
    code: "MIHAN-SEZ",
    latitude: 21.0943,
    longitude: 79.0606,
    radiusKm: 10,
    isActive: true,
  },
];
