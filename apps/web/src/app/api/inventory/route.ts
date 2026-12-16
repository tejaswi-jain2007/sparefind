import { NextResponse } from "next/server";
import { z } from "zod";
import { PartCondition, prisma } from "@sparefind/db";
import { haversineDistanceKm, normalizePartNumber } from "@sparefind/shared";
import { getSession, isAdminRole } from "@/lib/auth";
import {
  deriveInventoryStatus,
  findOrCreatePart,
  withFreshness,
} from "@/lib/inventory";

export const dynamic = "force-dynamic";

const createInventorySchema = z.object({
  partNumber: z.string().min(1).max(100),
  description: z.string().min(2).max(250),
  quantity: z.number().int().min(0).max(100000),
  condition: z
    .enum([PartCondition.NEW, PartCondition.REFURBISHED, PartCondition.USED])
    .default(PartCondition.NEW),
  unitPrice: z.number().min(0).optional().nullable(),
  brand: z.string().max(80).optional().nullable(),
  category: z.string().max(80).optional().nullable(),
  locationInShop: z.string().max(100).optional().nullable(),
  overwriteDuplicate: z.boolean().optional(),
});

export async function GET(req: Request) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const partQuery = searchParams.get("part_number")?.trim();
  const radiusParam = searchParams.get("radius");
  const latParam = searchParams.get("lat");
  const lngParam = searchParams.get("lng");
  const scope = searchParams.get("scope");

  const isAdmin = isAdminRole(session.role);
  const normalizedQuery = partQuery ? normalizePartNumber(partQuery) : null;

  const items = await prisma.inventory.findMany({
    where: {
      ...(isAdmin && scope === "all"
        ? {}
        : partQuery && isAdmin
        ? {}
        : { organizationId: session.organizationId }),
      ...(normalizedQuery
        ? {
            part: {
              OR: [
                { partNumber: { contains: normalizedQuery, mode: "insensitive" } },
                { name: { contains: partQuery!, mode: "insensitive" } },
              ],
            },
          }
        : {}),
    },
    include: {
      part: true,
      organization: {
        select: {
          id: true,
          name: true,
          type: true,
          verified: true,
          latitude: true,
          longitude: true,
          address: true,
        },
      },
    },
    orderBy: [{ lastConfirmedAt: "desc" }],
    take: 250,
  });

  const maxRadius = radiusParam ? Number(radiusParam) : null;
  const refLat = latParam ? Number(latParam) : null;
  const refLng = lngParam ? Number(lngParam) : null;

  const enriched = items
    .map((item) => {
      let distanceKm: number | null = null;
      if (
        refLat !== null &&
        refLng !== null &&
        item.organization.latitude &&
        item.organization.longitude
      ) {
        distanceKm = Number(
          haversineDistanceKm(
            refLat,
            refLng,
            Number(item.organization.latitude),
            Number(item.organization.longitude)
          ).toFixed(2)
        );
      }
      return {
        ...withFreshness(item),
        distanceKm,
      };
    })
    .filter((item) =>
      maxRadius !== null && item.distanceKm !== null
        ? item.distanceKm <= maxRadius
        : true
    );

  return NextResponse.json({ items: enriched });
}

export async function POST(req: Request) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createInventorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const normalized = normalizePartNumber(data.partNumber);
    if (!normalized) {
      return NextResponse.json(
        { error: "Part number cannot be empty after normalization" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const part = await findOrCreatePart(tx, {
        rawPartNumber: data.partNumber,
        description: data.description,
        brand: data.brand,
        category: data.category,
      });

      const existing = await tx.inventory.findUnique({
        where: {
          organizationId_partId: {
            organizationId: session.organizationId!,
            partId: part.id,
          },
        },
      });

      if (existing && !data.overwriteDuplicate) {
        return { duplicate: true as const, existingId: existing.id, partNumber: part.partNumber };
      }

      const status = deriveInventoryStatus(data.quantity);
      const item = existing
        ? await tx.inventory.update({
            where: { id: existing.id },
            data: {
              quantity: data.quantity,
              condition: data.condition,
              unitPrice: data.unitPrice ?? null,
              locationInShop: data.locationInShop?.trim() || null,
              lastConfirmedAt: new Date(),
              status,
            },
            include: { part: true },
          })
        : await tx.inventory.create({
            data: {
              organizationId: session.organizationId!,
              partId: part.id,
              quantity: data.quantity,
              condition: data.condition,
              unitPrice: data.unitPrice ?? null,
              locationInShop: data.locationInShop?.trim() || null,
              lastConfirmedAt: new Date(),
              status,
            },
            include: { part: true },
          });

      return { duplicate: false as const, item };
    });

    if (result.duplicate) {
      return NextResponse.json(
        {
          error: `Duplicate part number (${result.partNumber}) already exists in your inventory.`,
          duplicate: true,
          existingId: result.existingId,
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { ok: true, item: withFreshness(result.item) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create inventory error:", error);
    return NextResponse.json(
      { error: "Failed to save inventory item" },
      { status: 500 }
    );
  }
}
