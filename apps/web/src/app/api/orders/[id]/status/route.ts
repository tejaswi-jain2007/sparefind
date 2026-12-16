import { NextResponse } from "next/server";
import { z } from "zod";
import {
  OrderStatus,
  PaymentStatus,
  RequestStatus,
  prisma,
} from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";

const updateOrderSchema = z.object({
  status: z.nativeEnum(OrderStatus).optional(),
  paymentStatus: z.nativeEnum(PaymentStatus).optional(),
  trackingNote: z.string().max(300).optional().nullable(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession(req);
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order update" }, { status: 400 });
  }

  const existing = await prisma.order.findUnique({
    where: { id },
    include: {
      quote: {
        include: {
          match: {
            include: {
              requestItem: { include: { request: true } },
            },
          },
        },
      },
    },
  });

  if (!existing) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const request = existing.quote.match.requestItem.request;
  const data = parsed.data;

  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.order.update({
      where: { id },
      data: {
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.paymentStatus !== undefined
          ? { paymentStatus: data.paymentStatus }
          : {}),
        ...(data.trackingNote !== undefined
          ? { trackingNote: data.trackingNote }
          : {}),
      },
    });

    if (data.status === OrderStatus.DISPATCHED) {
      await tx.request.update({
        where: { id: request.id },
        data: { status: RequestStatus.DISPATCHED },
      });
    } else if (data.status === OrderStatus.DELIVERED) {
      await tx.request.update({
        where: { id: request.id },
        data: { status: RequestStatus.DELIVERED },
      });
    } else if (data.status === OrderStatus.CANCELLED) {
      await tx.request.update({
        where: { id: request.id },
        data: { status: RequestStatus.CANCELLED },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: session.userId ?? null,
        action: `ORDER_${data.status ?? "UPDATED"}`,
        entityType: "Request",
        entityId: request.id,
        metadata: {
          orderId: id,
          status: order.status,
          paymentStatus: order.paymentStatus,
          trackingNote: order.trackingNote,
        },
      },
    });

    return order;
  });

  return NextResponse.json({ ok: true, order: updated });
}
