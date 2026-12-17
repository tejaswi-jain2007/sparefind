import { NextResponse } from "next/server";
import { z } from "zod";
import {
  RequestStatus,
  Urgency,
  OrderStatus,
  prisma,
} from "@sparefind/db";
import { normalizePartNumber } from "@sparefind/shared";
import { getSession, isAdminRole } from "@/lib/auth";
import { generateRequestNumber } from "@/lib/requests";
import {
  broadcastRequestToSellers,
} from "@/lib/wa-bridge";

const sosRequestSchema = z.object({
  machineName: z.string().min(1).max(150),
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

export async function POST(req: Request) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = sosRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid SOS input" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const buyerOrg = await prisma.organization.findUnique({
      where: { id: session.organizationId },
      include: { zone: true },
    });

    if (!buyerOrg) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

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
          urgency: Urgency.BREAKDOWN,
          isSos: true,
          sosBroadcastedAt: new Date(),
          deliveryAddress: data.deliveryAddress.trim(),
          latitude: data.latitude ?? buyerOrg.latitude ?? null,
          longitude: data.longitude ?? buyerOrg.longitude ?? null,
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
          action: "SOS_REQUEST_CREATED",
          entityType: "Request",
          entityId: request.id,
          metadata: {
            requestNumber: request.requestNumber,
            urgency: request.urgency,
            isSos: true,
            itemCount: request.items.length,
          },
        },
      });

      return request;
    });

    // Broadcast SOS to all verified suppliers within 5km (and zone members)
    const broadcast = await broadcastRequestToSellers(created.id, 5);

    // Send SMS alerts to verified suppliers in the same zone
    if (buyerOrg.zoneId) {
      const zoneSuppliers = await prisma.organization.findMany({
        where: {
          zoneId: buyerOrg.zoneId,
          type: { in: ["DEALER", "REPAIR_SHOP"] },
          verified: true,
        },
        select: { phone: true, name: true },
      });

      for (const supplier of zoneSuppliers) {
        try {
          await fetch(`${process.env.WEB_APP_URL ?? "http://localhost:3000"}/api/sms/send`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              to: supplier.phone,
              message: `SOS ALERT: ${buyerOrg.name} needs ${data.items.map(i => i.description).join(", ")} urgently. Machine: ${data.machineName}. Reply HAA ${created.requestNumber} [price] on WhatsApp. Location: ${data.deliveryAddress}`,
            }),
          });
        } catch (err) {
          console.error(`SMS failed to ${supplier.phone}:`, err);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      request: created,
      broadcast,
      sos: true,
    }, { status: 201 });
  } catch (error) {
    console.error("SOS request error:", error);
    return NextResponse.json(
      { error: "Failed to create SOS request" },
      { status: 500 }
    );
  }
}
