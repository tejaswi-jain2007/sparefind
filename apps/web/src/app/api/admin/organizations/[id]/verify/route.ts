import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";

const verifySchema = z.object({
  verified: z.boolean(),
  reason: z.string().max(300).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdminRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }

  const existing = await prisma.organization.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Organization not found" }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.update({
      where: { id },
      data: { verified: parsed.data.verified },
    });

    await tx.auditLog.create({
      data: {
        actorId: session.userId ?? null,
        action: parsed.data.verified ? "SELLER_VERIFIED" : "SELLER_REJECTED",
        entityType: "Organization",
        entityId: id,
        metadata: {
          previousVerified: existing.verified,
          newVerified: parsed.data.verified,
          reason: parsed.data.reason ?? null,
        },
      },
    });

    return org;
  });

  return NextResponse.json({ organization: updated });
}
