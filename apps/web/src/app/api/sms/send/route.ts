import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, isAdminRole } from "@/lib/auth";
import { prisma } from "@sparefind/db";

const smsSendSchema = z.object({
  to: z.string().min(8),
  message: z.string().min(1).max(1600),
});

export async function POST(req: Request) {
  const session = await getSession(req);
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = smsSendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid SMS input" },
        { status: 400 }
      );
    }

    const { to, message } = parsed.data;

    // Mock SMS provider — logs to console. Configure TWILIO_* env vars for real SMS.
    const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID;
    const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioFromNumber = process.env.TWILIO_FROM_NUMBER;

    let provider = "mock";
    let status = "SENT";

    if (twilioAccountSid && twilioAuthToken && twilioFromNumber) {
      try {
        const response = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization:
                "Basic " +
                Buffer.from(`${twilioAccountSid}:${twilioAuthToken}`).toString(
                  "base64"
                ),
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
              From: twilioFromNumber,
              To: to,
              Body: message,
            }),
          }
        );
        if (response.ok) {
          provider = "twilio";
          status = "SENT";
        } else {
          status = "FAILED";
          console.error("Twilio SMS failed:", await response.text());
        }
      } catch (err) {
        console.error("Twilio SMS error:", err);
        status = "FAILED";
      }
    } else {
      console.log(`[MOCK SMS] To: ${to} | Message: ${message}`);
    }

    await prisma.smsLog.create({
      data: { to, message, status, provider },
    });

    return NextResponse.json({
      ok: true,
      to,
      status,
      provider,
      messageId: `sms-${Date.now()}`,
    });
  } catch (error) {
    console.error("SMS send error:", error);
    return NextResponse.json(
      { error: "Failed to send SMS" },
      { status: 500 }
    );
  }
}
