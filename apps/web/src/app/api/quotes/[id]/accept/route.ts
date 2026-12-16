import { NextResponse } from "next/server";
import { z } from "zod";
import { OrderStatus, QuoteStatus, RequestStatus, prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";

const acceptSchema = z.object({
  action: z.enum(["CONFIRM", "CANCEL"]).default("CONFIRM"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const parsed = acceptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const quote = await prisma.quote.findUnique({
    where: { id },
    include: {
      match: {
        include: {
          requestItem: {
            include: { request: true },
          },
        },
      },
    },
  });

  if (!quote) {
    return NextResponse.json({ error: "Quote not found" }, { status: 404 });
  }

  const request = quote.match.requestItem.request;
  if (
    request.buyerOrgId !== session.organizationId &&
    !isAdminRole(session.role)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (parsed.data.action === "CANCEL") {
    await prisma.$transaction(async (tx) => {
      await tx.quote.update({
        where: { id },
        data: { status: QuoteStatus.REJECTED },
      });
      await tx.auditLog.create({
        data: {
          actorId: session.userId ?? null,
          action: "QUOTE_REJECTED",
          entityType: "Request",
          entityId: request.id,
          metadata: { quoteId: id },
        },
      });
    });

    return NextResponse.json({ ok: true, status: "REJECTED" });
  }

  if (quote.validUntil.getTime() < Date.now()) {
    await prisma.quote.update({
      where: { id },
      data: { status: QuoteStatus.EXPIRED },
    });
    return NextResponse.json({ error: "Quote has expired" }, { status: 400 });
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.quote.update({
      where: { id },
      data: { status: QuoteStatus.ACCEPTED },
    });

    await tx.request.update({
      where: { id: request.id },
      data: { status: RequestStatus.CONFIRMED },
    });

    // Idempotent order creation (FR-QUOTE-04)
    const order = await tx.order.upsert({
      where: { quoteId: id },
      update: {},
      create: {
        quoteId: id,
        status: OrderStatus.CONFIRMED,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: session.userId ?? null,
        action: "ORDER_CONFIRMED",
        entityType: "Request",
        entityId: request.id,
        metadata: { quoteId: id, orderId: order.id },
      },
    });

    return order;
  });

  return NextResponse.json({ ok: true, order: result });
}
