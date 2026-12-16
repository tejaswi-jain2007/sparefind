import { NextResponse } from "next/server";
import { prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = isAdminRole(session.role);

  const orders = await prisma.order.findMany({
    where: isAdmin
      ? {}
      : {
          quote: {
            match: {
              OR: [
                { sellerOrgId: session.organizationId },
                { requestItem: { request: { buyerOrgId: session.organizationId } } },
              ],
            },
          },
        },
    include: {
      quote: {
        include: {
          match: {
            include: {
              sellerOrg: { select: { id: true, name: true, phone: true } },
              requestItem: {
                include: {
                  request: {
                    include: {
                      buyerOrg: { select: { id: true, name: true, phone: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ orders });
}
