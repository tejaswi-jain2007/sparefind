import { NextResponse } from "next/server";
import { z } from "zod";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DeliveryStatus, OrderStatus, prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";

const deliveryPhotoSchema = z.object({
  deliveryPhotoUrl: z.string().url(),
  meetPointLat: z.number().min(-90).max(90).optional(),
  meetPointLng: z.number().min(-180).max(180).optional(),
  deliveryStatus: z.nativeEnum(DeliveryStatus).default(DeliveryStatus.DELIVERED),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession(req);
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = deliveryPhotoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { id },
      include: { quote: { include: { match: { include: { requestItem: { include: { request: true } } } } } } },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const updated = await prisma.order.update({
      where: { id },
      data: {
        deliveryPhotoUrl: parsed.data.deliveryPhotoUrl,
        deliveryStatus: parsed.data.deliveryStatus,
        meetPointLat: parsed.data.meetPointLat ?? null,
        meetPointLng: parsed.data.meetPointLng ?? null,
        ...(parsed.data.deliveryStatus === DeliveryStatus.DELIVERED
          ? { deliveredAt: new Date(), status: OrderStatus.DELIVERED }
          : {}),
      },
    });

    // Notify buyer via WhatsApp that order is delivered
    const buyerPhone = order.quote.match.requestItem.request.contactPhone;
    const requestNumber = order.quote.match.requestItem.request.requestNumber;
    console.log(
      `[DELIVERY] Order ${order.id} for request ${requestNumber} marked ${parsed.data.deliveryStatus}. Buyer: ${buyerPhone}`
    );

    return NextResponse.json({ ok: true, order: updated });
  } catch (error) {
    console.error("Delivery photo update error:", error);
    return NextResponse.json(
      { error: "Failed to update delivery" },
      { status: 500 }
    );
  }
}
