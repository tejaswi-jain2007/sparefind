import { NextResponse } from "next/server";
import { z } from "zod";
import { OrgType, UserRole, prisma } from "@sparefind/db";
import { attachAuthCookies, getSession } from "@/lib/auth";
import { isValidPhone, normalizePhone } from "@/lib/phone";

const createOrgSchema = z
  .object({
    name: z.string().min(2).max(120),
    ownerName: z.string().min(2).max(100),
    type: z.enum([OrgType.FACTORY, OrgType.DEALER, OrgType.REPAIR_SHOP]),
    phone: z.string().min(10).max(20).optional(),
    address: z.string().min(5).max(300),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    gstNumber: z.string().max(20).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    const isSeller =
      data.type === OrgType.DEALER || data.type === OrgType.REPAIR_SHOP;
    if (isSeller && (data.latitude === undefined || data.longitude === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Location pin (latitude & longitude) is required for sellers",
        path: ["latitude"],
      });
    }
  });

export async function POST(req: Request) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = createOrgSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const phone = data.phone ? normalizePhone(data.phone) : session.phone;
    if (!isValidPhone(phone)) {
      return NextResponse.json({ error: "Invalid phone number" }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({ where: { phone } });
    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this phone number already exists" },
        { status: 409 }
      );
    }

    const role =
      data.type === OrgType.FACTORY ? UserRole.MAINTENANCE : UserRole.OWNER;

    const result = await prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: data.name.trim(),
          type: data.type,
          phone,
          address: data.address.trim(),
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          gstNumber: data.gstNumber?.trim() || null,
          verified: data.type === OrgType.FACTORY,
        },
      });

      const user = await tx.user.create({
        data: {
          organizationId: organization.id,
          name: data.ownerName.trim(),
          phone,
          role,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "ORGANIZATION_CREATED",
          entityType: "Organization",
          entityId: organization.id,
          metadata: { type: organization.type, verified: organization.verified },
        },
      });

      return { organization, user };
    });

    const cookieCarrier = NextResponse.json({ ok: true });
    const tokens = await attachAuthCookies(cookieCarrier, {
      userId: result.user.id,
      organizationId: result.organization.id,
      role: result.user.role,
      orgType: result.organization.type,
      phone: result.user.phone,
      needsOnboarding: false,
    });

    return NextResponse.json(
      {
        ok: true,
        accessToken: tokens.accessToken,
        organization: result.organization,
        user: result.user,
      },
      { status: 201, headers: cookieCarrier.headers }
    );
  } catch (error) {
    console.error("Create organization error:", error);
    return NextResponse.json(
      { error: "Failed to create organization" },
      { status: 500 }
    );
  }
}
