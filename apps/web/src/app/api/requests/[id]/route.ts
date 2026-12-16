import { NextResponse } from "next/server";
import { prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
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
    include: {
      buyerOrg: true,
      items: {
        include: {
          part: true,
          matches: {
            include: {
              sellerOrg: true,
              inventory: true,
              quotes: {
                include: { orders: true },
                orderBy: { createdAt: "desc" },
              },
            },
            orderBy: { confidence: "desc" },
          },
        },
      },
    },
  });

  if (!request) {
    return NextResponse.json({ error: "Request not found" }, { status: 404 });
  }

  if (
    request.buyerOrgId !== session.organizationId &&
    !isAdminRole(session.role)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const auditLogs = await prisma.auditLog.findMany({
    where: { entityType: "Request", entityId: request.id },
    include: { actor: { select: { name: true, role: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ request, auditLogs });
}
