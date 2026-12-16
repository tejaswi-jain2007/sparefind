import { NextResponse } from "next/server";
import { RequestStatus, prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession(req);
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const quote = await prisma.quote.findUnique({
    where: { id },
    include: {
      match: {
        include: {
          sellerOrg: true,
          requestItem: {
            include: {
              request: true,
            },
          },
        },
      },
    },
  });

  if (!quote) {
    return NextResponse.json({ error: "Quote not found" }, { status: 404 });
  }

  const request = quote.match.requestItem.request;

  await prisma.$transaction(async (tx) => {
    await tx.request.update({
      where: { id: request.id },
      data: { status: RequestStatus.QUOTED },
    });

    await tx.auditLog.create({
      data: {
        actorId: session.userId ?? null,
        action: "QUOTE_SENT",
        entityType: "Request",
        entityId: request.id,
        metadata: {
          quoteId: quote.id,
          total: Number(quote.total),
          contactPhone: request.contactPhone,
        },
      },
    });
  });

  // Best-effort dispatch to wa-service (wired to Baileys in Milestone 7)
  const waUrl = process.env.WA_SERVICE_URL ?? "http://localhost:3001";
  const message = `Stock mila (${request.requestNumber}): ${quote.match.requestItem.rawPartNumber}, ${quote.quantity} pcs, Total ₹${Number(quote.total)}. Reply CONFIRM ya CANCEL.`;

  fetch(`${waUrl}/api/wa/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to: request.contactPhone, message }),
  }).catch(() => {});

  return NextResponse.json({ ok: true, quoteId: quote.id, status: "QUOTED" });
}
