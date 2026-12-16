import { NextResponse } from "next/server";
import { RequestStatus, prisma } from "@sparefind/db";
import { haversineDistanceKm } from "@sparefind/shared";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sellerOrg = await prisma.organization.findUnique({
    where: { id: session.organizationId },
    include: { _count: { select: { inventory: true } } },
  });

  if (!sellerOrg) {
    return NextResponse.json({ error: "Organization not found" }, { status: 404 });
  }

  const requests = await prisma.request.findMany({
    where: {
      buyerOrgId: { not: sellerOrg.id },
      status: {
        in: [
          RequestStatus.OPEN,
          RequestStatus.MATCHING,
          RequestStatus.NOT_FOUND,
          RequestStatus.QUOTED,
        ],
      },
    },
    include: {
      buyerOrg: { select: { name: true, address: true } },
      items: {
        include: {
          matches: {
            where: { sellerOrgId: sellerOrg.id },
            select: { id: true, status: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const sellerLat = sellerOrg.latitude ? Number(sellerOrg.latitude) : null;
  const sellerLng = sellerOrg.longitude ? Number(sellerOrg.longitude) : null;

  const enriched = requests.map((r) => {
    let distanceKm: number | null = null;
    if (
      sellerLat !== null &&
      sellerLng !== null &&
      r.latitude !== null &&
      r.longitude !== null
    ) {
      distanceKm = Number(
        haversineDistanceKm(
          sellerLat,
          sellerLng,
          Number(r.latitude),
          Number(r.longitude)
        ).toFixed(2)
      );
    }

    const alreadyConfirmed = r.items.some((it) =>
      it.matches.some((m) => m.status === "CONFIRMED")
    );

    return {
      ...r,
      distanceKm,
      alreadyConfirmed,
    };
  });

  return NextResponse.json({
    organization: sellerOrg,
    requests: enriched,
  });
}
