export type FreshnessLabel = "CONFIRMED_TODAY" | "RECENT" | "STALE" | "EXPIRED";

/**
 * Computes freshness label from lastConfirmedAt (FR-INV-07).
 */
export function computeFreshnessLabel(
  lastConfirmedAt: Date,
  now: Date = new Date()
): FreshnessLabel {
  const diffDays = (now.getTime() - lastConfirmedAt.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays <= 1) return "CONFIRMED_TODAY";
  if (diffDays <= 7) return "RECENT";
  if (diffDays <= 30) return "STALE";
  return "EXPIRED";
}

/**
 * Haversine distance in kilometres between two lat/lng coordinates.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const MATCH_WEIGHTS = {
  freshness: 0.35,
  distance: 0.3,
  quantity: 0.2,
  reliability: 0.15,
} as const;

export function freshnessToScore(label: FreshnessLabel): number {
  switch (label) {
    case "CONFIRMED_TODAY":
      return 1.0;
    case "RECENT":
      return 0.75;
    case "STALE":
      return 0.35;
    case "EXPIRED":
      return 0.1;
  }
}

/**
 * Computes weighted match score in [0, 1] per Section 6.4 of the PRD.
 */
export function computeMatchScore(params: {
  freshness: FreshnessLabel;
  distanceKm: number;
  maxRadiusKm: number;
  availableQty: number;
  requestedQty: number;
  sellerReliability?: number;
}): number {
  const freshnessScore = freshnessToScore(params.freshness);
  const distanceScore = Math.max(0, 1 - params.distanceKm / Math.max(1, params.maxRadiusKm));
  const quantityScore = Math.min(1, params.availableQty / Math.max(1, params.requestedQty));
  const reliabilityScore = Math.min(1, Math.max(0, params.sellerReliability ?? 0.8));

  return (
    MATCH_WEIGHTS.freshness * freshnessScore +
    MATCH_WEIGHTS.distance * distanceScore +
    MATCH_WEIGHTS.quantity * quantityScore +
    MATCH_WEIGHTS.reliability * reliabilityScore
  );
}
