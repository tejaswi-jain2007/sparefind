import { NextResponse } from "next/server";
import { RequestStatus, prisma } from "@sparefind/db";
import { computeFreshnessLabel } from "@sparefind/shared";
import { getSession, isAdminRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSession(req);
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [requests, orders, sellers, inventory] = await Promise.all([
    prisma.request.findMany({
      select: {
        id: true,
        status: true,
        urgency: true,
        createdAt: true,
        items: { select: { _count: { select: { matches: true } } } },
      },
    }),
    prisma.order.findMany({ select: { id: true, status: true } }),
    prisma.organization.count({
      where: { verified: true, type: { in: ["DEALER", "REPAIR_SHOP"] } },
    }),
    prisma.inventory.findMany({ select: { lastConfirmedAt: true } }),
  ]);

  const countsByStatus: Record<string, number> = {
    OPEN: 0,
    MATCHING: 0,
    QUOTED: 0,
    CONFIRMED: 0,
    DISPATCHED: 0,
    DELIVERED: 0,
    NOT_FOUND: 0,
    CANCELLED: 0,
  };

  let matchedCount = 0;
  let quotedOrBeyondCount = 0;
  let confirmedOrBeyondCount = 0;
  let deliveredCount = 0;

  for (const r of requests) {
    countsByStatus[r.status] = (countsByStatus[r.status] ?? 0) + 1;
    const hasMatch = r.items.some((i) => i._count.matches > 0);
    if (hasMatch) matchedCount++;
    if (
      r.status === RequestStatus.QUOTED ||
      r.status === RequestStatus.CONFIRMED ||
      r.status === RequestStatus.DISPATCHED ||
      r.status === RequestStatus.DELIVERED
    ) {
      quotedOrBeyondCount++;
    }
    if (
      r.status === RequestStatus.CONFIRMED ||
      r.status === RequestStatus.DISPATCHED ||
      r.status === RequestStatus.DELIVERED
    ) {
      confirmedOrBeyondCount++;
    }
    if (r.status === RequestStatus.DELIVERED) {
      deliveredCount++;
    }
  }

  const totalRequests = requests.length;
  const pct = (n: number) =>
    totalRequests > 0 ? Math.round((n / totalRequests) * 100) : 0;

  const staleCount = inventory.filter((inv) => {
    const f = computeFreshnessLabel(inv.lastConfirmedAt);
    return f === "STALE" || f === "EXPIRED";
  }).length;

  return NextResponse.json({
    totalRequests,
    totalOrders: orders.length,
    activeVerifiedSellers: sellers,
    staleInventoryPct:
      inventory.length > 0 ? Math.round((staleCount / inventory.length) * 100) : 0,
    countsByStatus,
    rates: {
      matchRatePct: pct(matchedCount),
      quoteRatePct: pct(quotedOrBeyondCount),
      confirmationRatePct: pct(confirmedOrBeyondCount),
      deliveryRatePct: pct(deliveredCount),
    },
  });
}
