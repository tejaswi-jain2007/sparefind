import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sparefind/db";
import { getSession, isAdminRole } from "@/lib/auth";

const updateOrgSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  address: z.string().min(5).max(300).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  gstNumber: z.string().max(20).optional().nullable(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (session.organizationId !== id && !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const org = await prisma.organization.findUnique({
    where: { id },
    include: {
      users: { select: { id: true, name: true, phone: true, role: true } },
    },
  });

  if (!org) {
    return NextResponse.json({ error: "Organization not found" }, { status: 404 });
  }

  return NextResponse.json({ organization: org });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (session.organizationId !== id && !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateOrgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const updated = await prisma.organization.update({
    where: { id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name.trim() } : {}),
      ...(parsed.data.address !== undefined
        ? { address: parsed.data.address.trim() }
        : {}),
      ...(parsed.data.latitude !== undefined
        ? { latitude: parsed.data.latitude }
        : {}),
      ...(parsed.data.longitude !== undefined
        ? { longitude: parsed.data.longitude }
        : {}),
      ...(parsed.data.gstNumber !== undefined
        ? { gstNumber: parsed.data.gstNumber?.trim() || null }
        : {}),
    },
  });

  return NextResponse.json({ organization: updated });
}
