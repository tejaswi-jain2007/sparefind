import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, isAdminRole } from "@/lib/auth";
import { prisma } from "@sparefind/db";

const zoneSchema = z.object({
  name: z.string().min(1).max(100),
  code: z.string().min(2).max(20).toUpperCase(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusKm: z.number().min(1).max(100).default(10),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const zones = await prisma.zone.findMany({
    where: { isActive: true },
    include: {
      _count: { select: { organizations: true } },
    },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ zones });
}

export async function POST(req: Request) {
  const session = await getSession(req);
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = zoneSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid zone input" },
        { status: 400 }
      );
    }

    const zone = await prisma.zone.create({
      data: parsed.data,
    });

    return NextResponse.json({ ok: true, zone }, { status: 201 });
  } catch (error) {
    console.error("Create zone error:", error);
    return NextResponse.json(
      { error: "Failed to create zone" },
      { status: 500 }
    );
  }
}
