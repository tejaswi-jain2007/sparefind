import { NextResponse } from "next/server";
import { z } from "zod";
import { RequestStatus, Urgency, prisma } from "@sparefind/db";
import { normalizePartNumber } from "@sparefind/shared";
import { getSession, isAdminRole } from "@/lib/auth";
import { generateRequestNumber, URGENCY_RANK } from "@/lib/requests";

export const dynamic = "force-dynamic";

const createRequestSchema = z.object({
  machineName: z.string().min(1).max(150),
  urgency: z.enum([Urgency.BREAKDOWN, Urgency.TODAY, Urgency.THIS_WEEK]),
  deliveryAddress: z.string().min(4).max(300),
  contactPhone: z.string().min(10).max(20).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  items: z
    .array(
      z.object({
        rawPartNumber: z.string().min(1).max(120),
        description: z.string().min(1).max(300),
        quantity: z.number().int().min(1).max(10000),
        photoUrl: z.string().max(500).optional().nullable(),
      })
    )
    .min(1)
    .max(20),
});

export async function GET(req: Request) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const statusParam = searchParams.get("status") as RequestStatus | null;
  const urgencyParam = searchParams.get("urgency") as Urgency | null;
  const sort = searchParams.get("sort") ?? "urgency";

  const isAdmin = isAdminRole(session.role);

  const requests = await prisma.request.findMany({
    where: {
      ...(isAdmin ? {} : { buyerOrgId: session.organizationId }),
      ...(statusParam ? { status: statusParam } : {}),
      ...(urgencyParam ? { urgency: urgencyParam } : {}),
    },
    include: {
      buyerOrg: {
        select: { id: true, name: true, phone: true, address: true },
      },
      items: {
        include: {
          part: { select: { id: true, partNumber: true, name: true } },
          _count: { select: { matches: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const sorted = [...requests].sort((a, b) => {
    if (sort === "age") {
      return a.createdAt.getTime() - b.createdAt.getTime();
    }
    if (sort === "urgency") {
      const diff = URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency];
      if (diff !== 0) return diff;
    }
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  const now = Date.now();
  const SLA_MS = 2 * 60 * 60 * 1000;
  const enriched = sorted.map((r) => ({
    ...r,
    slaBreached:
      (r.status === RequestStatus.OPEN || r.status === RequestStatus.MATCHING) &&
      now - r.createdAt.getTime() > SLA_MS,
  }));

  return NextResponse.json({ requests: enriched });
}

export async function POST(req: Request) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request input" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const buyerOrg = await prisma.organization.findUnique({
      where: { id: session.organizationId },
    });

    const created = await prisma.$transaction(async (tx) => {
      const requestNumber = await generateRequestNumber(tx);

      const itemsData = await Promise.all(
        data.items.map(async (item) => {
          const normalized = normalizePartNumber(item.rawPartNumber);
          const part = normalized
            ? await tx.part.findUnique({ where: { partNumber: normalized } })
            : null;

          return {
            partId: part?.id ?? null,
            rawPartNumber: item.rawPartNumber.trim(),
            description: item.description.trim(),
            quantity: item.quantity,
            photoUrl: item.photoUrl || null,
          };
        })
      );

      const request = await tx.request.create({
        data: {
          requestNumber,
          buyerOrgId: session.organizationId!,
          contactPhone: data.contactPhone?.trim() || session.phone,
          machineName: data.machineName.trim(),
          urgency: data.urgency,
          deliveryAddress: data.deliveryAddress.trim(),
          latitude: data.latitude ?? buyerOrg?.latitude ?? null,
          longitude: data.longitude ?? buyerOrg?.longitude ?? null,
          status: RequestStatus.OPEN,
          items: {
            create: itemsData,
          },
        },
        include: {
          items: true,
          buyerOrg: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: session.userId ?? null,
          action: "REQUEST_CREATED",
          entityType: "Request",
          entityId: request.id,
          metadata: {
            requestNumber: request.requestNumber,
            urgency: request.urgency,
            itemCount: request.items.length,
          },
        },
      });

      return request;
    });

    return NextResponse.json({ ok: true, request: created }, { status: 201 });
  } catch (error) {
    console.error("Create request error:", error);
    return NextResponse.json(
      { error: "Failed to create request" },
      { status: 500 }
    );
  }
}
