import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { prisma } from "@sparefind/db";
import { normalizePartNumber } from "@sparefind/shared";
import { getSession } from "@/lib/auth";
import {
  deriveInventoryStatus,
  findOrCreatePart,
  parseCondition,
} from "@/lib/inventory";

function getField(row: Record<string, unknown>, keys: string[]): string {
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(row)) {
    lowerMap.set(k.trim().toLowerCase().replace(/[\s_-]+/g, ""), v);
  }
  for (const key of keys) {
    const val = lowerMap.get(key.toLowerCase().replace(/[\s_-]+/g, ""));
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      return String(val).trim();
    }
  }
  return "";
}

export async function POST(req: Request) {
  const session = await getSession(req);
  if (!session || !session.organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Missing file field in multipart form data" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return NextResponse.json(
        { error: "Uploaded file has no worksheets" },
        { status: 400 }
      );
    }

    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      workbook.Sheets[firstSheetName],
      { defval: "" }
    );

    if (rawRows.length === 0) {
      return NextResponse.json(
        { error: "Uploaded file is empty" },
        { status: 400 }
      );
    }

    const errors: Array<{ row: number; error: string }> = [];
    const duplicatesInFile: Array<{ row: number; partNumber: string }> = [];
    const seenNormalized = new Set<string>();

    interface ValidRow {
      rowNum: number;
      rawPartNumber: string;
      normalized: string;
      description: string;
      quantity: number;
      condition: ReturnType<typeof parseCondition>;
      unitPrice: number | null;
      brand: string | null;
      category: string | null;
      locationInShop: string | null;
    }

    const validRows: ValidRow[] = [];

    rawRows.forEach((raw, index) => {
      const rowNum = index + 2; // +1 header, +1 1-indexed
      const rawPartNumber = getField(raw, [
        "part_number",
        "partNumber",
        "part no",
        "sku",
      ]);
      const description = getField(raw, [
        "description",
        "part_name",
        "name",
        "desc",
      ]);
      const qtyStr = getField(raw, ["quantity", "qty", "stock"]);
      const condStr = getField(raw, ["condition"]);
      const priceStr = getField(raw, ["unit_price", "unitPrice", "price"]);
      const brand = getField(raw, ["brand", "make"]) || null;
      const category = getField(raw, ["category", "type"]) || null;
      const locationInShop =
        getField(raw, ["location_in_shop", "location", "rack", "bin"]) || null;

      if (!rawPartNumber) {
        errors.push({ row: rowNum, error: "Missing part_number" });
        return;
      }

      const normalized = normalizePartNumber(rawPartNumber);
      if (!normalized) {
        errors.push({ row: rowNum, error: "Invalid part_number" });
        return;
      }

      if (!description) {
        errors.push({ row: rowNum, error: "Missing description" });
        return;
      }

      const quantity = Number(qtyStr);
      if (qtyStr === "" || !Number.isInteger(quantity) || quantity < 0) {
        errors.push({
          row: rowNum,
          error: `Invalid quantity '${qtyStr}' (must be a non-negative integer)`,
        });
        return;
      }

      let unitPrice: number | null = null;
      if (priceStr !== "") {
        const parsedPrice = Number(priceStr);
        if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
          errors.push({
            row: rowNum,
            error: `Invalid unit_price '${priceStr}'`,
          });
          return;
        }
        unitPrice = parsedPrice;
      }

      if (seenNormalized.has(normalized)) {
        duplicatesInFile.push({ row: rowNum, partNumber: normalized });
        return;
      }
      seenNormalized.add(normalized);

      validRows.push({
        rowNum,
        rawPartNumber,
        normalized,
        description,
        quantity,
        condition: parseCondition(condStr),
        unitPrice,
        brand,
        category,
        locationInShop,
      });
    });

    let upsertedCount = 0;
    const now = new Date();

    if (validRows.length > 0) {
      await prisma.$transaction(
        async (tx) => {
          for (const row of validRows) {
            const part = await findOrCreatePart(tx, {
              rawPartNumber: row.rawPartNumber,
              description: row.description,
              brand: row.brand,
              category: row.category,
            });

            await tx.inventory.upsert({
              where: {
                organizationId_partId: {
                  organizationId: session.organizationId!,
                  partId: part.id,
                },
              },
              update: {
                quantity: row.quantity,
                condition: row.condition,
                unitPrice: row.unitPrice,
                locationInShop: row.locationInShop,
                lastConfirmedAt: now,
                status: deriveInventoryStatus(row.quantity),
              },
              create: {
                organizationId: session.organizationId!,
                partId: part.id,
                quantity: row.quantity,
                condition: row.condition,
                unitPrice: row.unitPrice,
                locationInShop: row.locationInShop,
                lastConfirmedAt: now,
                status: deriveInventoryStatus(row.quantity),
              },
            });
            upsertedCount++;
          }

          await tx.auditLog.create({
            data: {
              actorId: session.userId ?? null,
              action: "INVENTORY_UPLOADED",
              entityType: "Organization",
              entityId: session.organizationId!,
              metadata: {
                fileName: file.name,
                totalRows: rawRows.length,
                upsertedCount,
                errorCount: errors.length,
                duplicateCount: duplicatesInFile.length,
              },
            },
          });
        },
        { timeout: 25000 }
      );
    }

    return NextResponse.json({
      ok: true,
      totalRows: rawRows.length,
      upsertedCount,
      errors,
      duplicatesInFile,
    });
  } catch (error) {
    console.error("Inventory upload error:", error);
    return NextResponse.json(
      { error: "Failed to process uploaded file" },
      { status: 500 }
    );
  }
}
