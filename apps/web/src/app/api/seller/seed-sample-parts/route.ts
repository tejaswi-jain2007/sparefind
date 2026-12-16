import { NextResponse } from "next/server";
import { InventoryStatus, PartCondition, prisma } from "@sparefind/db";
import { getSession } from "@/lib/auth";

export async function POST(req: Request) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parts = await prisma.part.findMany({ take: 10 });
  const now = new Date();

  let added = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    await prisma.inventory.upsert({
      where: {
        organizationId_partId: {
          organizationId: session.organizationId,
          partId: p.id,
        },
      },
      update: {
        lastConfirmedAt: now,
      },
      create: {
        organizationId: session.organizationId,
        partId: p.id,
        quantity: 5 + (i % 6),
        condition: PartCondition.NEW,
        unitPrice: 250 + i * 100,
        locationInShop: `Rack-${i + 1}`,
        lastConfirmedAt: now,
        status: InventoryStatus.AVAILABLE,
      },
    });
    added++;
  }

  return NextResponse.json({ ok: true, addedCount: added });
}
