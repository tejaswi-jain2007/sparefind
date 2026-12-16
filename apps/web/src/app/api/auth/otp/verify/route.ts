import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sparefind/db";
import { attachAuthCookies, SessionPayload } from "@/lib/auth";
import { normalizePhone } from "@/lib/phone";

const verifyOtpSchema = z.object({
  phone: z.string().min(10).max(20),
  code: z.string().length(6),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Phone and 6-digit OTP code are required" },
        { status: 400 }
      );
    }

    const phone = normalizePhone(parsed.data.phone);
    const otpRecord = await prisma.otpCode.findFirst({
      where: {
        phone,
        code: parsed.data.code,
        consumed: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otpRecord) {
      return NextResponse.json(
        { error: "Invalid or expired OTP" },
        { status: 401 }
      );
    }

    await prisma.otpCode.update({
      where: { id: otpRecord.id },
      data: { consumed: true },
    });

    const user = await prisma.user.findUnique({
      where: { phone },
      include: { organization: true },
    });

    const sessionPayload: SessionPayload = user
      ? {
          userId: user.id,
          organizationId: user.organizationId,
          role: user.role,
          orgType: user.organization.type,
          phone: user.phone,
          needsOnboarding: false,
        }
      : {
          phone,
          needsOnboarding: true,
        };

    const res = NextResponse.json({
      ok: true,
      needsOnboarding: !user,
      user: user
        ? {
            id: user.id,
            name: user.name,
            phone: user.phone,
            role: user.role,
            organization: user.organization,
          }
        : null,
    });

    const tokens = await attachAuthCookies(res, sessionPayload);
    return NextResponse.json(
      {
        ok: true,
        needsOnboarding: !user,
        accessToken: tokens.accessToken,
        user: user
          ? {
              id: user.id,
              name: user.name,
              phone: user.phone,
              role: user.role,
              organization: user.organization,
            }
          : null,
      },
      { headers: res.headers }
    );
  } catch (error) {
    console.error("OTP verify error:", error);
    return NextResponse.json(
      { error: "Failed to verify OTP" },
      { status: 500 }
    );
  }
}
