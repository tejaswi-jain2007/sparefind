import { NextResponse } from "next/server";
import { z } from "zod";
import { RequestStatus, prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";
import { BUYER_CANCELLABLE_STATUSES } from "@/lib/requests";

const patchStatusSchema = z.object({
  status: z.nativeEnum(RequestStatus),
  note: z.string().max(300).optional(),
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
  const existing = await prisma.request.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Request not found" }, { status: 404 });
  }

  const isAdmin = isAdminRole(session.role);
  const isOwner = existing.buyerOrgId === session.organizationId;

  if (!isAdmin && !isOwner) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = patchStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const nextStatus = parsed.data.status;

  if (!isAdmin) {
    if (nextStatus !== RequestStatus.CANCELLED) {
      return NextResponse.json(
        { error: "Only Ops can transition to this status" },
        { status: 403 }
      );
    }
    if (!BUYER_CANCELLABLE_STATUSES.has(existing.status)) {
      return NextResponse.json(
        { error: "Cannot cancel request after a quote has been sent/confirmed" },
        { status: 400 }
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const reqRow = await tx.request.update({
      where: { id },
      data: { status: nextStatus },
    });

    await tx.auditLog.create({
      data: {
        actorId: session.userId ?? null,
        action: `REQUEST_STATUS_${nextStatus}`,
        entityType: "Request",
        entityId: id,
        metadata: {
          from: existing.status,
          to: nextStatus,
          note: parsed.data.note ?? null,
        },
      },
    });

    return reqRow;
  });

  return NextResponse.json({ ok: true, request: updated });
}
