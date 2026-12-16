import { NextResponse } from "next/server";
import { signWebhookPayload } from "@/lib/wa-webhook";

export async function POST(req: Request) {
  const body = await req.json();
  const rawBody = JSON.stringify({
    from: String(body.from ?? ""),
    text: String(body.text ?? ""),
  });

  const webUrl = process.env.WEB_APP_URL ?? "http://localhost:3000";
  const res = await fetch(`${webUrl}/api/wa/incoming`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Webhook-Signature": signWebhookPayload(rawBody),
    },
    body: rawBody,
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}
