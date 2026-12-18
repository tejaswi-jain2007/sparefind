import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@sparefind/db";
import { isValidPhone, normalizePhone } from "@/lib/phone";

const sendOtpSchema = z.object({
  phone: z.string().min(10).max(20),
});

const RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_EXPIRY_MS = 10 * 60 * 1000;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = sendOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid phone number" },
        { status: 400 }
      );
    }

    const phone = normalizePhone(parsed.data.phone);
    if (!isValidPhone(phone)) {
      return NextResponse.json(
        { error: "Invalid phone number format" },
        { status: 400 }
      );
    }

    const latest = await prisma.otpCode.findFirst({
      where: { phone },
      orderBy: { createdAt: "desc" },
    });

    if (latest) {
      const elapsedMs = Date.now() - latest.createdAt.getTime();
      if (elapsedMs < RESEND_COOLDOWN_MS) {
        const retryAfterSec = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
        return NextResponse.json(
          {
            error: `Please wait ${retryAfterSec}s before requesting another OTP.`,
            retryAfterSec,
          },
          { status: 429 }
        );
      }
    }

    const code = String(randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

    await prisma.otpCode.create({
      data: {
        phone,
        code,
        expiresAt,
      },
    });

    const provider = process.env.OTP_PROVIDER ?? "mock";
    if (provider === "mock") {
      console.log(`[OTP MOCK] ${phone} -> ${code} (expires in 10m)`);
    }

    return NextResponse.json({
      ok: true,
      phone,
      expiresInSec: 600,
      ...(provider === "mock" && process.env.NODE_ENV !== "production"
        ? { devOtp: code }
        : {}),
    });
  } catch (error) {
    console.error("OTP send error:", error);
    const msg = error instanceof Error ? error.message : String(error);
    const isDbError =
      msg.includes("Can't reach database server") ||
      msg.includes("Environment variable not found: DATABASE_URL") ||
      msg.includes("P1001");
    if (isDbError) {
      return NextResponse.json(
        {
          error:
            "Database unavailable. Start PostgreSQL (docker compose up -d or pg_ctl start) and run pnpm db:push && pnpm db:seed.",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Failed to send OTP" },
      { status: 500 }
    );
  }
}
