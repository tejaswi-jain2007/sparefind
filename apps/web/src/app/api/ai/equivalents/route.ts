import { NextResponse } from "next/server";
import { z } from "zod";
import { InventoryStatus, prisma } from "@sparefind/db";
import { haversineDistanceKm, normalizePartNumber } from "@sparefind/shared";
import { findSemanticPartEquivalents, isGroqConfigured } from "@/lib/groq";

const equivalentsSchema = z.object({
  rawPartNumber: z.string().min(2, "Part number is required"),
  description: z.string().optional(),
  machineName: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  radiusKm: z.number().min(1).max(100).default(25),
});

export async function POST(req: Request) {
  if (!isGroqConfigured()) {
    return NextResponse.json(
      {
        error:
          "GROQ_API_KEY is not set. Add it to .env to enable AI Cross-Reference Equivalents.",
        aiConfigured: false,
      },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = equivalentsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 }
      );
    }

    const { rawPartNumber, description, machineName, latitude, longitude, radiusKm } =
      parsed.data;

    const aiResult = await findSemanticPartEquivalents(
      rawPartNumber,
      description,
      machineName
    );

    const normalizedCodes = aiResult.equivalents
      .map((e) => normalizePartNumber(e.partNumber))
      .filter((code) => code.length >= 2);

    // Check live verified inventory for any of those equivalent part numbers
    const stockMatches =
      normalizedCodes.length > 0
        ? await prisma.inventory.findMany({
            where: {
              quantity: { gt: 0 },
              status: { not: InventoryStatus.OUT },
              organization: { verified: true },
              OR: normalizedCodes.map((code) => ({
                part: {
                  partNumber: { contains: code, mode: "insensitive" },
                },
              })),
            },
            include: {
              part: true,
              organization: {
                select: {
                  id: true,
                  name: true,
                  phone: true,
                  address: true,
                  latitude: true,
                  longitude: true,
                },
              },
            },
            take: 15,
          })
        : [];

    const nearbyStock = stockMatches
      .map((row) => {
        let distanceKm = 5;
        if (
          latitude !== undefined &&
          longitude !== undefined &&
          row.organization.latitude !== null &&
          row.organization.longitude !== null
        ) {
          distanceKm = haversineDistanceKm(
            latitude,
            longitude,
            Number(row.organization.latitude),
            Number(row.organization.longitude)
          );
        }
        return {
          inventoryId: row.id,
          partNumber: row.part.partNumber,
          partName: row.part.name,
          brand: row.part.brand,
          quantity: row.quantity,
          unitPrice: row.unitPrice ? Number(row.unitPrice) : null,
          sellerName: row.organization.name,
          sellerAddress: row.organization.address,
          distanceKm: Number(distanceKm.toFixed(2)),
        };
      })
      .filter((s) => s.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 6);

    return NextResponse.json({
      aiConfigured: true,
      engine: "groq-llm",
      ...aiResult,
      nearbyStock,
    });
  } catch (err) {
    console.error("AI equivalents error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to compute equivalent parts",
      },
      { status: 500 }
    );
  }
}
