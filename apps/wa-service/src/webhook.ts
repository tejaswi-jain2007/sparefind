import { createHmac } from "node:crypto";

export interface IncomingWebhookPayload {
  from: string;
  text?: string;
  imageBase64?: string | null;
  imageMime?: string | null;
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  } | null;
}

function signBody(rawBody: string): string {
  const secret =
    process.env.WA_WEBHOOK_SECRET ?? "dev-webhook-secret-change-in-production";
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

export async function forwardToWebApp(
  payload: IncomingWebhookPayload
): Promise<{ reply?: string; requestNumber?: string }> {
  const webUrl = process.env.WEB_APP_URL ?? "http://localhost:3000";
  const rawBody = JSON.stringify(payload);
  const signature = signBody(rawBody);

  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(`${webUrl}/api/wa/incoming`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Webhook-Signature": signature,
        },
        body: rawBody,
      });

      if (res.ok) {
        return (await res.json()) as { reply?: string; requestNumber?: string };
      }
      lastError = new Error(`Webhook HTTP ${res.status}`);
    } catch (err) {
      lastError = err;
    }

    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 300 * 2 ** (attempt - 1)));
    }
  }

  throw lastError;
}
