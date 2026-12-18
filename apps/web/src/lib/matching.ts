import { InventoryStatus, MatchStatus, RequestStatus, prisma } from "@sparefind/db";
import {
  computeFreshnessLabel,
  computeMatchScore,
  haversineDistanceKm,
  normalizePartNumber,
} from "@sparefind/shared";
import { findSemanticPartEquivalents, isGroqConfigured } from "@/lib/groq";

export interface MatchCandidate {
  inventoryId: string;
  sellerOrgId: string;
  sellerName: string;
  sellerPhone: string;
  distanceKm: number;
  quantity: number;
  unitPrice: number | null;
  freshnessLabel: ReturnType<typeof computeFreshnessLabel>;
  score: number;
  matchType: "EXACT" | "ALIAS" | "FUZZY" | "AI_EQUIVALENT";
  equivalentNote?: string;
}

export async function findCandidatesForItem(params: {
  rawPartNumber: string;
  partId: string | null;
  requestedQty: number;
  buyerOrgId: string;
  buyerLat: number | null;
  buyerLng: number | null;
  radiusKm: number;
}): Promise<MatchCandidate[]> {
  const normalized = normalizePartNumber(params.rawPartNumber);

  // 1. Exact normalized part number or linked partId
  let inventoryRows = await prisma.inventory.findMany({
    where: {
      quantity: { gt: 0 },
      status: { not: InventoryStatus.OUT },
      organizationId: { not: params.buyerOrgId },
      organization: { verified: true },
      part: params.partId
        ? { id: params.partId }
        : { partNumber: normalized },
    },
    include: {
      part: true,
      organization: true,
    },
  });

  let matchType: "EXACT" | "ALIAS" | "FUZZY" | "AI_EQUIVALENT" = "EXACT";
  let equivalentMap = new Map<string, string>();

  // 2. Fallback: aliases or fuzzy substring match
  if (inventoryRows.length === 0 && normalized.length >= 3) {
    matchType = "ALIAS";
    inventoryRows = await prisma.inventory.findMany({
      where: {
        quantity: { gt: 0 },
        status: { not: InventoryStatus.OUT },
        organizationId: { not: params.buyerOrgId },
        organization: { verified: true },
        part: {
          OR: [
            { aliases: { has: params.rawPartNumber.trim() } },
            { partNumber: { contains: normalized, mode: "insensitive" } },
            { name: { contains: params.rawPartNumber.trim(), mode: "insensitive" } },
          ],
        },
      },
      include: {
        part: true,
        organization: true,
      },
      take: 30,
    });

    if (
      inventoryRows.length > 0 &&
      !inventoryRows.some((r) =>
        r.part.aliases.includes(params.rawPartNumber.trim())
      )
    ) {
      matchType = "FUZZY";
    }
  }

  // 3. AI Semantic Cross-Reference Equivalents (Groq) when exact/alias/fuzzy yields nothing
  if (inventoryRows.length === 0 && normalized.length >= 3 && isGroqConfigured()) {
    try {
      const aiEq = await findSemanticPartEquivalents(params.rawPartNumber);
      const eqCodes = aiEq.equivalents
        .map((e) => {
          const code = normalizePartNumber(e.partNumber);
          if (code.length >= 2) {
            equivalentMap.set(
              code,
              `${e.partNumber} (${e.brand}) — ${e.matchReason}`
            );
          }
          return code;
        })
        .filter((c) => c.length >= 2);

      if (eqCodes.length > 0) {
        matchType = "AI_EQUIVALENT";
        inventoryRows = await prisma.inventory.findMany({
          where: {
            quantity: { gt: 0 },
            status: { not: InventoryStatus.OUT },
            organizationId: { not: params.buyerOrgId },
            organization: { verified: true },
            OR: eqCodes.map((code) => ({
              part: {
                partNumber: { contains: code, mode: "insensitive" },
              },
            })),
          },
          include: {
            part: true,
            organization: true,
          },
          take: 20,
        });
      }
    } catch (err) {
      console.warn("AI equivalent matching failed:", err);
    }
  }

  const candidates: MatchCandidate[] = [];

  for (const row of inventoryRows) {
    let distanceKm = 5; // fallback if coordinates are missing
    if (
      params.buyerLat !== null &&
      params.buyerLng !== null &&
      row.organization.latitude !== null &&
      row.organization.longitude !== null
    ) {
      distanceKm = haversineDistanceKm(
        params.buyerLat,
        params.buyerLng,
        Number(row.organization.latitude),
        Number(row.organization.longitude)
      );
    }

    if (distanceKm > params.radiusKm) {
      continue;
    }

    const freshnessLabel = computeFreshnessLabel(row.lastConfirmedAt);
    const score = computeMatchScore({
      freshness: freshnessLabel,
      distanceKm,
      maxRadiusKm: params.radiusKm,
      availableQty: row.quantity,
      requestedQty: params.requestedQty,
      sellerReliability: 0.85,
    });

    const eqNote =
      matchType === "AI_EQUIVALENT"
        ? Array.from(equivalentMap.entries()).find(([code]) =>
            row.part.partNumber.toUpperCase().includes(code.toUpperCase())
          )?.[1]
        : undefined;

    candidates.push({
      inventoryId: row.id,
      sellerOrgId: row.organizationId,
      sellerName: row.organization.name,
      sellerPhone: row.organization.phone,
      distanceKm: Number(distanceKm.toFixed(2)),
      quantity: row.quantity,
      unitPrice: row.unitPrice ? Number(row.unitPrice) : null,
      freshnessLabel,
      score: Number(score.toFixed(4)),
      matchType,
      ...(eqNote ? { equivalentNote: eqNote } : {}),
    });
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, 5);
}

export async function runMatchingForRequest(
  requestId: string,
  radiusKm: number,
  actorId?: string
) {
  const request = await prisma.request.findUnique({
    where: { id: requestId },
    include: {
      buyerOrg: true,
      items: true,
    },
  });

  if (!request) return null;

  const buyerLat =
    request.latitude !== null
      ? Number(request.latitude)
      : request.buyerOrg.latitude !== null
      ? Number(request.buyerOrg.latitude)
      : null;
  const buyerLng =
    request.longitude !== null
      ? Number(request.longitude)
      : request.buyerOrg.longitude !== null
      ? Number(request.buyerOrg.longitude)
      : null;

  let totalMatches = 0;

  for (const item of request.items) {
    const candidates = await findCandidatesForItem({
      rawPartNumber: item.rawPartNumber,
      partId: item.partId,
      requestedQty: item.quantity,
      buyerOrgId: request.buyerOrgId,
      buyerLat,
      buyerLng,
      radiusKm,
    });

    for (const c of candidates) {
      const existing = await prisma.match.findFirst({
        where: {
          requestItemId: item.id,
          inventoryId: c.inventoryId,
        },
      });

      if (!existing) {
        await prisma.match.create({
          data: {
            requestItemId: item.id,
            sellerOrgId: c.sellerOrgId,
            inventoryId: c.inventoryId,
            confidence: c.score,
            distanceKm: c.distanceKm,
            status: MatchStatus.SUGGESTED,
          },
        });
      }
      totalMatches++;
    }
  }

  const nextStatus =
    totalMatches > 0 ? RequestStatus.MATCHING : RequestStatus.NOT_FOUND;

  if (
    request.status === RequestStatus.OPEN ||
    request.status === RequestStatus.MATCHING ||
    request.status === RequestStatus.NOT_FOUND
  ) {
    await prisma.request.update({
      where: { id: request.id },
      data: { status: nextStatus },
    });

    await prisma.auditLog.create({
      data: {
        actorId: actorId ?? null,
        action: totalMatches > 0 ? "MATCHES_FOUND" : "MATCHES_NOT_FOUND",
        entityType: "Request",
        entityId: request.id,
        metadata: { radiusKm, totalMatches },
      },
    });
  }

  return { totalMatches, status: nextStatus };
}
