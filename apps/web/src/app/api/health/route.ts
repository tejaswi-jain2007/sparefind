import { NextResponse } from "next/server";
import { prisma } from "@sparefind/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const [orgCount, partCount, inventoryCount] = await Promise.all([
      prisma.organization.count(),
      prisma.part.count(),
      prisma.inventory.count(),
    ]);

    return NextResponse.json({
      status: "ok",
      service: "sparefind-web",
      db: "connected",
      counts: {
        organizations: orgCount,
        parts: partCount,
        inventory: inventoryCount,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Health check failed:", error);
    return NextResponse.json(
      {
        status: "error",
        service: "sparefind-web",
        db: "disconnected",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
