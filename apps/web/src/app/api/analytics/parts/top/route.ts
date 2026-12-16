import { NextResponse } from "next/server";
import { RequestStatus, prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSession(req);
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const items = await prisma.requestItem.findMany({
    select: {
      rawPartNumber: true,
      quantity: true,
      request: { select: { status: true } },
    },
  });

  const requestedMap = new Map<string, { partNumber: string; requests: number; totalQty: number }>();
  const unfilledMap = new Map<string, { partNumber: string; requests: number; totalQty: number }>();

  for (const it of items) {
    const key = it.rawPartNumber.trim().toUpperCase();
    const cur = requestedMap.get(key) ?? { partNumber: key, requests: 0, totalQty: 0 };
    cur.requests += 1;
    cur.totalQty += it.quantity;
    requestedMap.set(key, cur);

    if (it.request.status === RequestStatus.NOT_FOUND) {
      const unf = unfilledMap.get(key) ?? { partNumber: key, requests: 0, totalQty: 0 };
      unf.requests += 1;
      unf.totalQty += it.quantity;
      unfilledMap.set(key, unf);
    }
  }

  const topRequested = Array.from(requestedMap.values())
    .sort((a, b) => b.requests - a.requests)
    .slice(0, 20);

  const topUnfilled = Array.from(unfilledMap.values())
    .sort((a, b) => b.requests - a.requests)
    .slice(0, 20);

  return NextResponse.json({ topRequested, topUnfilled });
}
