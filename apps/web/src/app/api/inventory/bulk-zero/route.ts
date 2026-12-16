import { NextResponse } from "next/server";
import { z } from "zod";
import { InventoryStatus, prisma } from "@sparefind/db";
import { getSession } from "@/lib/auth";

const bulkZeroSchema = z.object({
  ids: z.array(z.string().uuid()).optional(),
  all: z.boolean().optional(),
});

export async function POST(req: Request) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = bulkZeroSchema.safeParse(body);
  if (!parsed.success || (!parsed.data.all && !parsed.data.ids?.length)) {
    return NextResponse.json(
      { error: "Provide 'ids' array or 'all: true'" },
      { status: 400 }
    );
  }

  const updated = await prisma.inventory.updateMany({
    where: {
      organizationId: session.organizationId,
      ...(parsed.data.all ? {} : { id: { in: parsed.data.ids } }),
    },
    data: {
      quantity: 0,
      status: InventoryStatus.OUT,
      lastConfirmedAt: new Date(),
    },
  });

  return NextResponse.json({ ok: true, updatedCount: updated.count });
}
