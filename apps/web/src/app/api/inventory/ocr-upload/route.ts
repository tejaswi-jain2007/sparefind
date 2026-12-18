import { NextResponse } from "next/server";
import { z } from "zod";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { PartCondition, InventoryStatus, prisma } from "@sparefind/db";
import { normalizePartNumber } from "@sparefind/shared";
import { getSession } from "@/lib/auth";
import { findOrCreatePart, deriveInventoryStatus } from "@/lib/inventory";
import { extractStockRegisterFromImage, isGroqConfigured } from "@/lib/groq";

const ocrUploadSchema = z.object({
  imageBase64: z.string().min(1),
  imageMime: z.string().optional().nullable(),
  organizationId: z.string().optional(),
});

export async function POST(req: Request) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = ocrUploadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid OCR input" },
        { status: 400 }
      );
    }

    const { imageBase64, imageMime } = parsed.data;
    const orgId = session.organizationId!;

    // Save the uploaded image
    const ext = imageMime === "image/png" ? ".png" : ".jpg";
    const uploadDir = path.resolve(
      process.cwd(),
      process.env.UPLOAD_DIR ?? "../../uploads"
    );
    await mkdir(uploadDir, { recursive: true });
    const filename = `ocr-${Date.now()}-${randomUUID().slice(0, 8)}${ext}`;
    const filePath = path.join(uploadDir, filename);
    await writeFile(filePath, Buffer.from(imageBase64, "base64"));
    const photoUrl = `/api/uploads/${filename}`;

    // Parse OCR results: prefer Groq Vision AI when configured, fall back to Tesseract.js
    const parsedItems: Array<{
      rawPartNumber: string;
      description: string;
      brand?: string | null;
      category?: string | null;
      unitPrice?: number | null;
      quantity: number;
      confidence: number;
    }> = [];
    let ocrText = "";
    let engine: "groq-vision" | "tesseract" = "tesseract";

    if (isGroqConfigured()) {
      try {
        const groqResult = await extractStockRegisterFromImage(
          imageBase64,
          imageMime ?? "image/jpeg"
        );
        if (groqResult.items.length > 0) {
          engine = "groq-vision";
          for (const it of groqResult.items) {
            parsedItems.push({
              rawPartNumber: it.rawPartNumber.trim(),
              description: it.description.trim() || it.rawPartNumber.trim(),
              brand: it.brand ?? null,
              category: it.category ?? null,
              unitPrice: it.unitPrice ?? null,
              quantity: it.quantity,
              confidence: it.confidence,
            });
          }
          ocrText = groqResult.items
            .map((i) => `${i.rawPartNumber} | ${i.description} | qty ${i.quantity}`)
            .join("\n");
        }
      } catch (groqErr) {
        console.warn("Groq Vision OCR failed, falling back to Tesseract:", groqErr);
      }
    }

    if (parsedItems.length === 0) {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng");
      const { data: ocrResult } = await worker.recognize(filePath);
      await worker.terminate();

      ocrText = ocrResult.text || "";
      const lines = ocrText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

      for (const line of lines) {
        if (line.length < 3) continue;
        const partMatch = line.match(/([A-Z]{2,}[- ]?\d{3,}[A-Z0-9-]*)/i);
        const qtyMatch = line.match(/(\d{1,4})\s*(pcs|pieces|qty|nos|no\.|units)?/i);

        if (partMatch) {
          const rawPartNumber = partMatch[1].trim();
          const normalized = normalizePartNumber(rawPartNumber);
          const quantity = qtyMatch ? Math.min(Math.max(Number(qtyMatch[1]), 1), 10000) : 1;
          const description = line.replace(partMatch[0], "").replace(qtyMatch?.[0] || "", "").trim() || rawPartNumber;

          if (normalized) {
            parsedItems.push({
              rawPartNumber,
              description,
              quantity,
              confidence: 0.85,
            });
          }
        }
      }

      if (parsedItems.length === 0 && ocrText.trim().length > 0) {
        parsedItems.push({
          rawPartNumber: ocrText.trim().slice(0, 120),
          description: ocrText.trim().slice(0, 300),
          quantity: 1,
          confidence: 0.5,
        });
      }
    }

    // Create inventory items
    const now = new Date();
    const createdInventory = [];

    for (const item of parsedItems) {
      const part = await prisma.$transaction(async (tx) => {
        const p = await findOrCreatePart(tx, {
          rawPartNumber: item.rawPartNumber,
          description: item.description,
          brand: item.brand ?? null,
          category: item.category ?? null,
        });

        const inventory = await tx.inventory.upsert({
          where: {
            organizationId_partId: {
              organizationId: orgId,
              partId: p.id,
            },
          },
          update: {
            quantity: item.quantity,
            condition: PartCondition.NEW,
            unitPrice: item.unitPrice ?? null,
            locationInShop: null,
            lastConfirmedAt: now,
            status: deriveInventoryStatus(item.quantity),
          },
          create: {
            organizationId: orgId,
            partId: p.id,
            quantity: item.quantity,
            condition: PartCondition.NEW,
            unitPrice: item.unitPrice ?? null,
            locationInShop: null,
            lastConfirmedAt: now,
            status: deriveInventoryStatus(item.quantity),
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: session.userId ?? null,
            action: "INVENTORY_OCR_UPLOAD",
            entityType: "Inventory",
            entityId: inventory.id,
            metadata: {
              rawPartNumber: item.rawPartNumber,
              normalizedPartNumber: p.partNumber,
              quantity: item.quantity,
              source: "OCR_PHOTO",
              photoUrl,
              confidence: item.confidence,
            },
          },
        });

        return { ...inventory, part: p, ocrConfidence: item.confidence };
      });

      createdInventory.push(part);
    }

    return NextResponse.json({
      ok: true,
      engine,
      photoUrl,
      ocrText,
      parsedItems,
      createdInventory: createdInventory.map((i) => ({
        id: i.id,
        partNumber: i.part.partNumber,
        name: i.part.name,
        quantity: i.quantity,
        status: i.status,
        ocrConfidence: i.ocrConfidence,
      })),
    });
  } catch (error) {
    console.error("OCR upload error:", error);
    return NextResponse.json(
      { error: "Failed to process OCR upload" },
      { status: 500 }
    );
  }
}
