import { createHmac, timingSafeEqual } from "node:crypto";

export function signWebhookPayload(rawBody: string): string {
  const secret =
    process.env.WA_WEBHOOK_SECRET ?? "dev-webhook-secret-change-in-production";
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null
): boolean {
  if (!signature) return false;
  const expected = signWebhookPayload(rawBody);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
