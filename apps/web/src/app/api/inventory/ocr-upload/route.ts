import { NextResponse } from "next/server";
import { z } from "zod";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { PartCondition, InventoryStatus, prisma } from "@sparefind/db";
import { normalizePartNumber } from "@sparefind/shared";
import { getSession } from "@/lib/auth";
import { findOrCreatePart } from "@/lib/inventory";
import { deriveInventoryStatus } from "@/lib/inventory";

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

    // Run OCR using Tesseract.js
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng");
    const { data: ocrResult } = await worker.recognize(filePath);
    await worker.terminate();

    const ocrText = ocrResult.text || "";
    const lines = ocrText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

    // Parse OCR results for part number, quantity, description
    // Heuristic: look for alphanumeric codes (part numbers) and numbers (quantities)
    const parsedItems: Array<{
      rawPartNumber: string;
      description: string;
      quantity: number;
      confidence: number;
    }> = [];

    for (const line of lines) {
      // Skip very short lines
      if (line.length < 3) continue;

      // Try to find a part number pattern (alphanumeric with dashes/slashes)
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
            confidence: 0.85, // OCR confidence estimate
          });
        }
      }
    }

    // If no structured items found, create one item from the full text
    if (parsedItems.length === 0 && ocrText.trim().length > 0) {
      parsedItems.push({
        rawPartNumber: ocrText.trim().slice(0, 120),
        description: ocrText.trim().slice(0, 300),
        quantity: 1,
        confidence: 0.5,
      });
    }

    // Create inventory items
    const now = new Date();
    const createdInventory = [];

    for (const item of parsedItems) {
      const part = await prisma.$transaction(async (tx) => {
        const p = await findOrCreatePart(tx, {
          rawPartNumber: item.rawPartNumber,
          description: item.description,
          brand: null,
          category: null,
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
            unitPrice: null,
            locationInShop: null,
            lastConfirmedAt: now,
            status: deriveInventoryStatus(item.quantity),
          },
          create: {
            organizationId: orgId,
            partId: p.id,
            quantity: item.quantity,
            condition: PartCondition.NEW,
            unitPrice: null,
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
