import { NextResponse } from "next/server";
import { prisma } from "@sparefind/db";
import { computeFreshnessLabel } from "@sparefind/shared";
import { getSession, isAdminRole } from "@/lib/auth";
import { runMatchingForRequest } from "@/lib/matching";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const isAdmin = isAdminRole(session.role);

  const request = await prisma.request.findUnique({
    where: { id },
    select: { id: true, buyerOrgId: true },
  });
  if (!request) {
    return NextResponse.json({ error: "Request not found" }, { status: 404 });
  }
  if (!isAdmin && request.buyerOrgId !== session.organizationId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const radiusKm = Math.max(1, Number(searchParams.get("radius") ?? 25));

  const existingCount = await prisma.match.count({
    where: { requestItem: { requestId: id } },
  });
  if (existingCount === 0 && isAdmin) {
    await runMatchingForRequest(id, radiusKm, session.userId);
  }

  const items = await prisma.requestItem.findMany({
    where: { requestId: id },
    include: {
      matches: {
        include: {
          sellerOrg: {
            select: {
              id: true,
              name: true,
              phone: true,
              address: true,
              verified: true,
            },
          },
          inventory: true,
        },
        orderBy: { confidence: "desc" },
        take: isAdmin ? 5 : 3,
      },
    },
  });

  const formatted = items.map((item) => ({
    requestItemId: item.id,
    rawPartNumber: item.rawPartNumber,
    quantity: item.quantity,
    matches: item.matches.map((m) => ({
      id: m.id,
      status: m.status,
      confidence: Number(m.confidence),
      distanceKm: Number(m.distanceKm),
      sellerOrg: m.sellerOrg,
      inventory: {
        id: m.inventory.id,
        quantity: m.inventory.quantity,
        unitPrice: m.inventory.unitPrice ? Number(m.inventory.unitPrice) : null,
        condition: m.inventory.condition,
        lastConfirmedAt: m.inventory.lastConfirmedAt,
        freshnessLabel: computeFreshnessLabel(m.inventory.lastConfirmedAt),
      },
    })),
  }));

  return NextResponse.json({ items: formatted });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession(req);
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const radiusKm = Math.max(1, Number(body?.radiusKm ?? 25));

  const result = await runMatchingForRequest(id, radiusKm, session.userId);
  if (!result) {
    return NextResponse.json({ error: "Request not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, ...result });
}
