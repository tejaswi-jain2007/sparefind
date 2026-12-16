import { NextResponse } from "next/server";
import { RequestStatus, prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSession(req);
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const breaches = await prisma.request.findMany({
    where: {
      status: { in: [RequestStatus.OPEN, RequestStatus.MATCHING] },
      createdAt: { lt: twoHoursAgo },
    },
    include: {
      buyerOrg: { select: { name: true, phone: true } },
      items: { select: { rawPartNumber: true, quantity: true } },
    },
    orderBy: { createdAt: "asc" },
    take: 50,
  });

  return NextResponse.json({ breaches });
}
