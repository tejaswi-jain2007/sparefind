import { NextResponse } from "next/server";
import { z } from "zod";
import { MatchStatus, QuoteStatus, prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";

const createQuoteSchema = z.object({
  matchId: z.string().uuid(),
  unitPrice: z.number().positive(),
  quantity: z.number().int().min(1).max(10000),
  deliveryFee: z.number().min(0).default(0),
  tax: z.number().min(0).default(0),
  validHours: z.number().min(0.5).max(72).default(2),
});

export async function POST(req: Request) {
  const session = await getSession(req);
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createQuoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid quote input" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const match = await prisma.match.findUnique({
      where: { id: data.matchId },
      include: { requestItem: true, sellerOrg: true },
    });

    if (!match) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }
    if (
      match.status !== MatchStatus.CONFIRMED &&
      match.status !== MatchStatus.PARTIAL
    ) {
      return NextResponse.json(
        { error: "Match must be CONFIRMED or PARTIAL before quoting" },
        { status: 400 }
      );
    }

    const total =
      data.unitPrice * data.quantity + data.deliveryFee + data.tax;
    const validUntil = new Date(
      Date.now() + data.validHours * 60 * 60 * 1000
    );

    const quote = await prisma.$transaction(async (tx) => {
      const created = await tx.quote.create({
        data: {
          matchId: data.matchId,
          unitPrice: data.unitPrice,
          quantity: data.quantity,
          deliveryFee: data.deliveryFee,
          tax: data.tax,
          total,
          validUntil,
          status: QuoteStatus.SENT,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: session.userId ?? null,
          action: "QUOTE_CREATED",
          entityType: "Request",
          entityId: match.requestItem.requestId,
          metadata: {
            quoteId: created.id,
            sellerName: match.sellerOrg.name,
            total,
          },
        },
      });

      return created;
    });

    return NextResponse.json({ ok: true, quote }, { status: 201 });
  } catch (error) {
    console.error("Create quote error:", error);
    return NextResponse.json(
      { error: "Failed to create quote" },
      { status: 500 }
    );
  }
}
