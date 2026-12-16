import { NextResponse } from "next/server";
import { z } from "zod";
import { InventoryStatus, PartCondition, prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";
import { deriveInventoryStatus, withFreshness } from "@/lib/inventory";

const patchInventorySchema = z.object({
  quantity: z.number().int().min(0).max(100000).optional(),
  unitPrice: z.number().min(0).nullable().optional(),
  condition: z
    .enum([PartCondition.NEW, PartCondition.REFURBISHED, PartCondition.USED])
    .optional(),
  locationInShop: z.string().max(100).nullable().optional(),
  status: z
    .enum([InventoryStatus.AVAILABLE, InventoryStatus.LOW, InventoryStatus.OUT])
    .optional(),
  confirmNow: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.inventory.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Inventory item not found" }, { status: 404 });
  }

  if (
    existing.organizationId !== session.organizationId &&
    !isAdminRole(session.role)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = patchInventorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const nextQty = data.quantity ?? existing.quantity;
  const nextStatus =
    data.status ??
    (data.quantity !== undefined ? deriveInventoryStatus(nextQty) : existing.status);

  const updated = await prisma.inventory.update({
    where: { id },
    data: {
      ...(data.quantity !== undefined ? { quantity: data.quantity } : {}),
      ...(data.unitPrice !== undefined ? { unitPrice: data.unitPrice } : {}),
      ...(data.condition !== undefined ? { condition: data.condition } : {}),
      ...(data.locationInShop !== undefined
        ? { locationInShop: data.locationInShop }
        : {}),
      status: nextStatus,
      ...(data.confirmNow || data.quantity !== undefined
        ? { lastConfirmedAt: new Date() }
        : {}),
    },
    include: { part: true },
  });

  return NextResponse.json({ ok: true, item: withFreshness(updated) });
}
