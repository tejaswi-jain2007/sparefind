import express from "express";
import {
  getLatestQrDataUrl,
  getWaStatus,
  logoutAndResetWhatsApp,
  sendWhatsAppMessage,
  startWhatsAppSocket,
} from "./socket.js";

const app = express();
app.use(express.json());

const PORT = Number(process.env.WA_PORT ?? process.env.PORT ?? 3001);

app.get("/api/wa/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "sparefind-wa-service",
    baileys: getWaStatus(),
    qrDataUrl: getLatestQrDataUrl(),
    timestamp: new Date().toISOString(),
  });
});

app.post("/api/wa/send", async (req, res) => {
  const { to, message } = req.body ?? {};
  if (!to || !message) {
    res.status(400).json({ error: "Missing 'to' or 'message'" });
    return;
  }

  try {
    const result = await sendWhatsAppMessage(String(to), String(message));
    res.json({ ok: true, ...result, to });
  } catch (err) {
    console.error("Send error:", err);
    res.status(500).json({ error: "Failed to send WhatsApp message" });
  }
});

app.post("/api/wa/reconnect", async (_req, res) => {
  await logoutAndResetWhatsApp();
  res.json({ ok: true, baileys: getWaStatus() });
});

app.listen(PORT, () => {
  console.log(`SpareFind WA service listening on http://localhost:${PORT}`);
  if (process.env.WA_AUTO_START !== "false") {
    void startWhatsAppSocket();
  }
});
