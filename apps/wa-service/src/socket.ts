import fs from "node:fs/promises";
import path from "node:path";
import makeWASocket, {
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  WASocket,
} from "@whiskeysockets/baileys";
import pino from "pino";
import qrcode from "qrcode-terminal";
import QRCode from "qrcode";
import { forwardToWebApp } from "./webhook.js";

let sock: WASocket | null = null;
let connectionState: "disconnected" | "qr_pending" | "connected" = "disconnected";
let latestQrDataUrl: string | null = null;

export function getWaStatus() {
  return connectionState;
}

export function getLatestQrDataUrl() {
  return latestQrDataUrl;
}

export async function logoutAndResetWhatsApp() {
  try {
    await sock?.logout();
  } catch {
    // ignore if not logged in
  }
  sock = null;
  connectionState = "disconnected";
  latestQrDataUrl = null;
  const authDir = path.resolve(process.cwd(), "auth_info");
  await fs.rm(authDir, { recursive: true, force: true }).catch(() => {});
  void startWhatsAppSocket();
}

function toJid(phoneOrJid: string): string {
  if (phoneOrJid.includes("@")) return phoneOrJid;
  const digits = phoneOrJid.replace(/\D/g, "");
  return `${digits}@s.whatsapp.net`;
}

export async function sendWhatsAppMessage(to: string, message: string) {
  if (!sock || connectionState !== "connected") {
    console.log(`[wa-service offline] Would send to ${to}: ${message}`);
    return { sent: false, reason: "wa_not_connected" };
  }
  await sock.sendMessage(toJid(to), { text: message });
  return { sent: true };
}

export async function startWhatsAppSocket() {
  const authDir = path.resolve(process.cwd(), "auth_info");
  const { state, saveCreds } = await useMultiFileAuthState(authDir);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      connectionState = "qr_pending";
      latestQrDataUrl = await QRCode.toDataURL(qr, { width: 240, margin: 1 });
      console.log("\n[SpareFind WA] Scan this QR code with WhatsApp:");
      qrcode.generate(qr, { small: true });
    }
    if (connection === "open") {
      connectionState = "connected";
      latestQrDataUrl = null;
      console.log("[SpareFind WA] WhatsApp socket connected!");
    } else if (connection === "close") {
      connectionState = "disconnected";
      const statusCode = (
        lastDisconnect?.error as { output?: { statusCode?: number } } | undefined
      )?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      console.log(
        `[SpareFind WA] Connection closed (code=${statusCode}). Reconnect=${shouldReconnect}`
      );
      if (shouldReconnect) {
        setTimeout(() => {
          void startWhatsAppSocket();
        }, 3000);
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    console.log(`[SpareFind WA] messages.upsert type=${type} count=${messages.length}`);
    if (type !== "notify") return;
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;
      const remoteJid = msg.key.remoteJid ?? "";
      if (
        !remoteJid ||
        remoteJid === "status@broadcast" ||
        remoteJid.endsWith("@g.us")
      ) {
        continue;
      }

      const keyAny = msg.key as { remoteJidAlt?: string };
      let pnJid = remoteJid.endsWith("@s.whatsapp.net")
        ? remoteJid
        : keyAny.remoteJidAlt;

      if (!pnJid && remoteJid.endsWith("@lid")) {
        try {
          pnJid = (await sock?.signalRepository?.lidMapping?.getPNForLID(remoteJid)) ?? undefined;
        } catch {
          // ignore lookup failure
        }
      }

      const phoneDigits = (pnJid ?? remoteJid).split("@")[0].split(":")[0];
      const phone = `+${phoneDigits}`;
      const text =
        msg.message.conversation ??
        msg.message.extendedTextMessage?.text ??
        msg.message.imageMessage?.caption ??
        "";

      console.log(`[SpareFind WA] Incoming from ${phone} (${remoteJid}): "${text}"`);

      let imageBase64: string | null = null;
      let imageMime: string | null = null;
      if (msg.message.imageMessage) {
        try {
          const buffer = await downloadMediaMessage(msg, "buffer", {});
          imageBase64 = Buffer.from(buffer).toString("base64");
          imageMime = msg.message.imageMessage.mimetype ?? "image/jpeg";
        } catch (err) {
          console.error("[SpareFind WA] Media download failed:", err);
        }
      }

      const loc = msg.message.locationMessage;
      const location =
        loc && loc.degreesLatitude && loc.degreesLongitude
          ? {
              latitude: loc.degreesLatitude,
              longitude: loc.degreesLongitude,
              address: loc.address ?? loc.name ?? undefined,
            }
          : null;

      try {
        const result = await forwardToWebApp({
          from: phone,
          text,
          imageBase64,
          imageMime,
          location,
        });
        if (result.reply) {
          await sendWhatsAppMessage(remoteJid, result.reply);
        }
      } catch (err) {
        console.error("[SpareFind WA] Webhook error:", err);
      }
    }
  });
}
