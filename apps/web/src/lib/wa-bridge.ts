import {
  MatchStatus,
  OrgType,
  QuoteStatus,
  RequestStatus,
  prisma,
} from "@sparefind/db";
import { haversineDistanceKm } from "@sparefind/shared";
import { runMatchingForRequest } from "@/lib/matching";

export interface DispatchedMessage {
  to: string;
  sellerName: string;
  distanceKm: number;
  message: string;
  sentViaBaileys: boolean;
}

const DEFAULT_RADIUS_KM = 5;

export async function sendWaOutbound(
  to: string,
  message: string
): Promise<boolean> {
  const waUrl = process.env.WA_SERVICE_URL ?? "http://localhost:3001";
  try {
    const res = await fetch(`${waUrl}/api/wa/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to, message }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { sent?: boolean };
    return Boolean(data.sent);
  } catch {
    return false;
  }
}

/**
 * Broadcasts a needy person's request on WhatsApp to ALL verified nearby
 * dealers, repair shops, and factories within a 5 km radius.
 */
export async function broadcastRequestToSellers(
  requestId: string,
  radiusKm: number = DEFAULT_RADIUS_KM
): Promise<{
  notifiedCount: number;
  radiusKm: number;
  dispatched: DispatchedMessage[];
}> {
  await runMatchingForRequest(requestId, radiusKm);

  const request = await prisma.request.findUnique({
    where: { id: requestId },
    include: {
      buyerOrg: true,
      items: true,
    },
  });

  if (!request) return { notifiedCount: 0, radiusKm, dispatched: [] };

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

  const allVerified = await prisma.organization.findMany({
    where: {
      verified: true,
      id: { not: request.buyerOrgId },
      type: { in: [OrgType.DEALER, OrgType.REPAIR_SHOP, OrgType.FACTORY] },
    },
  });

  const nearbyOrgs: Array<{
    id: string;
    name: string;
    phone: string;
    distanceKm: number;
  }> = [];

  for (const org of allVerified) {
    let dist = 0;
    if (
      buyerLat !== null &&
      buyerLng !== null &&
      org.latitude !== null &&
      org.longitude !== null
    ) {
      dist = haversineDistanceKm(
        buyerLat,
        buyerLng,
        Number(org.latitude),
        Number(org.longitude)
      );
      if (dist > radiusKm) continue;
    }
    nearbyOrgs.push({
      id: org.id,
      name: org.name,
      phone: org.phone,
      distanceKm: Number(dist.toFixed(2)),
    });
  }

  nearbyOrgs.sort((a, b) => a.distanceKm - b.distanceKm);

  const itemSummary = request.items
    .map((i) => `${i.rawPartNumber} (${i.quantity} pcs)`)
    .join(", ");

  const mapLink =
    buyerLat !== null && buyerLng !== null
      ? `\nMap: https://maps.google.com/?q=${buyerLat},${buyerLng}`
      : "";

  const dispatched: DispatchedMessage[] = [];
  for (const org of nearbyOrgs) {
    const msg = [
      `🚨 *Need Nearby (${org.distanceKm} km away)* — ${request.requestNumber}`,
      `Part: ${itemSummary}`,
      `Machine: ${request.machineName}`,
      `Urgency: ${request.urgency}`,
      `Location: ${request.deliveryAddress}${mapLink}`,
      ``,
      `Agar aapke paas yeh part hai toh reply karein:`,
      `*HAA ${request.requestNumber}* (ya *HAA ${request.requestNumber} 320* price ke saath)`,
    ].join("\n");

    const sentViaBaileys = await sendWaOutbound(org.phone, msg);
    dispatched.push({
      to: org.phone,
      sellerName: org.name,
      distanceKm: org.distanceKm,
      message: msg,
      sentViaBaileys,
    });

    await prisma.auditLog.create({
      data: {
        action: "SELLER_WA_BROADCAST",
        entityType: "Request",
        entityId: request.id,
        metadata: {
          sellerOrgId: org.id,
          sellerPhone: org.phone,
          distanceKm: org.distanceKm,
          radiusKm,
          sentViaBaileys,
        },
      },
    });
  }

  return { notifiedCount: dispatched.length, radiusKm, dispatched };
}

/**
 * Handles a nearby person/dealer replying `HAA` / `YES` (with optional requestNumber & price).
 * Immediately sends the responder's Contact + Address + Google Maps Location to the needy buyer!
 */
export async function handleSellerYesReply(params: {
  sellerPhone: string;
  requestNumber?: string;
  unitPrice?: number | null;
}): Promise<{
  reply: string;
  buyerNotified?: { to: string; message: string };
}> {
  const sellerOrg = await prisma.organization.findUnique({
    where: { phone: params.sellerPhone },
  });
  if (!sellerOrg) {
    return {
      reply:
        "Aapka number registered nahi hai. Kripya onboarding link par register karein.",
    };
  }

  const request = params.requestNumber
    ? await prisma.request.findUnique({
        where: { requestNumber: params.requestNumber.toUpperCase() },
        include: { buyerOrg: true, items: { include: { matches: true } } },
      })
    : await prisma.request.findFirst({
        where: {
          status: { in: [RequestStatus.OPEN, RequestStatus.MATCHING] },
          buyerOrgId: { not: sellerOrg.id },
        },
        orderBy: { createdAt: "desc" },
        include: { buyerOrg: true, items: { include: { matches: true } } },
      });

  if (!request || request.items.length === 0) {
    return { reply: `Koi active request nahi mili.` };
  }

  const firstItem = request.items[0];
  let distanceKm = 0;
  if (
    request.latitude !== null &&
    request.longitude !== null &&
    sellerOrg.latitude !== null &&
    sellerOrg.longitude !== null
  ) {
    distanceKm = Number(
      haversineDistanceKm(
        Number(request.latitude),
        Number(request.longitude),
        Number(sellerOrg.latitude),
        Number(sellerOrg.longitude)
      ).toFixed(2)
    );
  }

  // Record confirmed match if seller has an inventory item, else still share contact/location
  let match = firstItem.matches.find((m) => m.sellerOrgId === sellerOrg.id);
  if (!match) {
    const inv = await prisma.inventory.findFirst({
      where: { organizationId: sellerOrg.id },
    });
    if (inv) {
      match = await prisma.match.create({
        data: {
          requestItemId: firstItem.id,
          sellerOrgId: sellerOrg.id,
          inventoryId: inv.id,
          confidence: 0.9,
          distanceKm,
          status: MatchStatus.CONFIRMED,
        },
      });
    }
  } else {
    match = await prisma.match.update({
      where: { id: match.id },
      data: { status: MatchStatus.CONFIRMED },
    });
  }

  let priceLine = "";
  if (params.unitPrice && match) {
    const total = params.unitPrice * firstItem.quantity;
    await prisma.quote.create({
      data: {
        matchId: match.id,
        unitPrice: params.unitPrice,
        quantity: firstItem.quantity,
        deliveryFee: 0,
        tax: 0,
        total,
        validUntil: new Date(Date.now() + 2 * 60 * 60 * 1000),
        status: QuoteStatus.SENT,
      },
    });
    await prisma.request.update({
      where: { id: request.id },
      data: { status: RequestStatus.QUOTED },
    });
    priceLine = `\nPrice: ₹${params.unitPrice}/pc (Total ₹${total})\nOrder lock karne ke liye *CONFIRM* reply karein.`;
  } else {
    await prisma.request.update({
      where: { id: request.id },
      data: { status: RequestStatus.CONFIRMED },
    });
  }

  const sellerMapLink =
    sellerOrg.latitude !== null && sellerOrg.longitude !== null
      ? `\nMap Location: https://maps.google.com/?q=${Number(sellerOrg.latitude)},${Number(sellerOrg.longitude)}`
      : "";

  const buyerMsg = [
    `✅ *Part Mil Gaya!* (${request.requestNumber})`,
    `Part: ${firstItem.rawPartNumber} (${firstItem.quantity} pcs)`,
    `Name: ${sellerOrg.name}`,
    `Contact: ${sellerOrg.phone}`,
    `Address: ${sellerOrg.address} (${distanceKm} km away)${sellerMapLink}${priceLine}`,
  ].join("\n");

  await sendWaOutbound(request.contactPhone, buyerMsg);

  await prisma.auditLog.create({
    data: {
      action: "SELLER_CONTACT_SHARED",
      entityType: "Request",
      entityId: request.id,
      metadata: {
        sellerOrgId: sellerOrg.id,
        sellerPhone: sellerOrg.phone,
        distanceKm,
      },
    },
  });

  return {
    reply: `Dhanyavaad ${sellerOrg.name}! Aapka contact (${sellerOrg.phone}) aur location needy person ko WhatsApp par bhej diya gaya hai.`,
    buyerNotified: { to: request.contactPhone, message: buyerMsg },
  };
}
