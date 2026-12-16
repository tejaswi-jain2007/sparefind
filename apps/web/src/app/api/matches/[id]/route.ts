import { NextResponse } from "next/server";
import { z } from "zod";
import { MatchStatus, prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";

const patchMatchSchema = z.object({
  status: z.enum([
    MatchStatus.SUGGESTED,
    MatchStatus.CONFIRMED,
    MatchStatus.UNAVAILABLE,
    MatchStatus.PARTIAL,
  ]),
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
  const parsed = patchMatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid match status" }, { status: 400 });
  }

  const existing = await prisma.match.findUnique({
    where: { id },
    include: { requestItem: true, sellerOrg: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const match = await tx.match.update({
      where: { id },
      data: { status: parsed.data.status },
    });

    await tx.auditLog.create({
      data: {
        actorId: session.userId ?? null,
        action: `MATCH_${parsed.data.status}`,
        entityType: "Request",
        entityId: existing.requestItem.requestId,
        metadata: {
          matchId: id,
          sellerName: existing.sellerOrg.name,
        },
      },
    });

    return match;
  });

  return NextResponse.json({ ok: true, match: updated });
}
