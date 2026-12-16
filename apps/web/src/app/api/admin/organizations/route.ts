import { NextResponse } from "next/server";
import { z } from "zod";
import {
  InventoryStatus,
  OrgType,
  PartCondition,
  UserRole,
  prisma,
} from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";
import { normalizePhone } from "@/lib/phone";

export const dynamic = "force-dynamic";

const adminCreateOrgSchema = z.object({
  name: z.string().min(2).max(120),
  ownerName: z.string().min(2).max(100),
  phone: z.string().min(10).max(20),
  address: z.string().min(3).max(300),
  latitude: z.number().min(-90).max(90).default(22.6258),
  longitude: z.number().min(-180).max(180).default(75.8035),
  seedParts: z.boolean().default(true),
});

export async function GET(req: Request) {
  const session = await getSession(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdminRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const verifiedParam = searchParams.get("verified");
  const typeParam = searchParams.get("type") as OrgType | null;

  const organizations = await prisma.organization.findMany({
    where: {
      ...(verifiedParam !== null ? { verified: verifiedParam === "true" } : {}),
      ...(typeParam ? { type: typeParam } : {}),
    },
    include: {
      users: { select: { id: true, name: true, phone: true, role: true } },
      _count: { select: { inventory: true, buyerRequests: true } },
    },
    orderBy: [{ verified: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ organizations });
}

export async function POST(req: Request) {
  const session = await getSession(req);
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = adminCreateOrgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const phone = normalizePhone(data.phone);

  const existing = await prisma.organization.findUnique({ where: { phone } });
  if (existing) {
    return NextResponse.json(
      { error: `Organization with phone ${phone} already exists` },
      { status: 409 }
    );
  }

  const org = await prisma.$transaction(async (tx) => {
    const created = await tx.organization.create({
      data: {
        name: data.name.trim(),
        type: OrgType.DEALER,
        phone,
        address: data.address.trim(),
        latitude: data.latitude,
        longitude: data.longitude,
        verified: true,
        users: {
          create: {
            name: data.ownerName.trim(),
            phone,
            role: UserRole.OWNER,
          },
        },
      },
    });

    if (data.seedParts) {
      const parts = await tx.part.findMany({ take: 10 });
      const now = new Date();
      for (let i = 0; i < parts.length; i++) {
        await tx.inventory.create({
          data: {
            organizationId: created.id,
            partId: parts[i].id,
            quantity: 5 + (i % 6),
            condition: PartCondition.NEW,
            unitPrice: 250 + i * 100,
            locationInShop: `Rack-${i + 1}`,
            lastConfirmedAt: now,
            status: InventoryStatus.AVAILABLE,
          },
        });
      }
    }

    return created;
  });

  return NextResponse.json({ ok: true, organization: org }, { status: 201 });
}
