import { NextResponse } from "next/server";
import { prisma } from "@sparefind/db";
import { getSession } from "@/lib/auth";

export async function POST(req: Request) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.inventory.updateMany({
      where: {
        organizationId: session.organizationId!,
        quantity: { gt: 0 },
      },
      data: { lastConfirmedAt: now },
    });

    await tx.auditLog.create({
      data: {
        actorId: session.userId ?? null,
        action: "STOCK_CONFIRMED_ALL",
        entityType: "Organization",
        entityId: session.organizationId!,
        metadata: { confirmedCount: updated.count },
      },
    });

    return updated;
  });

  return NextResponse.json({
    ok: true,
    confirmedCount: result.count,
    confirmedAt: now.toISOString(),
  });
}
