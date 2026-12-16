import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sparefind/db";
import { getSession } from "@/lib/auth";
import { handleSellerYesReply } from "@/lib/wa-bridge";

const respondSchema = z.object({
  unitPrice: z.number().positive().optional().nullable(),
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
  const request = await prisma.request.findUnique({
    where: { id },
    select: { requestNumber: true },
  });
  if (!request) {
    return NextResponse.json({ error: "Request not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = respondSchema.safeParse(body);
  const unitPrice = parsed.success ? parsed.data.unitPrice ?? null : null;

  const org = await prisma.organization.findUnique({
    where: { id: session.organizationId },
    select: { phone: true },
  });

  const result = await handleSellerYesReply({
    sellerPhone: org?.phone ?? session.phone,
    requestNumber: request.requestNumber,
    unitPrice,
  });

  return NextResponse.json({ ok: true, ...result });
}
