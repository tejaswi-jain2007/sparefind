import {
  InventoryStatus,
  PartCondition,
  Prisma,
  prisma,
} from "@sparefind/db";
import {
  computeFreshnessLabel,
  normalizePartNumber,
} from "@sparefind/shared";

export function deriveInventoryStatus(quantity: number): InventoryStatus {
  if (quantity <= 0) return InventoryStatus.OUT;
  if (quantity <= 2) return InventoryStatus.LOW;
  return InventoryStatus.AVAILABLE;
}

export async function findOrCreatePart(
  tx: Prisma.TransactionClient,
  input: {
    rawPartNumber: string;
    description: string;
    brand?: string | null;
    category?: string | null;
  }
) {
  const normalized = normalizePartNumber(input.rawPartNumber);
  const existing = await tx.part.findUnique({
    where: { partNumber: normalized },
  });

  if (existing) {
    const rawTrimmed = input.rawPartNumber.trim();
    if (
      rawTrimmed &&
      rawTrimmed !== existing.partNumber &&
      !existing.aliases.includes(rawTrimmed)
    ) {
      return tx.part.update({
        where: { id: existing.id },
        data: { aliases: { push: rawTrimmed } },
      });
    }
    return existing;
  }

  return tx.part.create({
    data: {
      partNumber: normalized,
      name: input.description.trim(),
      brand: input.brand?.trim() || null,
      category: input.category?.trim() || "General",
      aliases:
        input.rawPartNumber.trim() !== normalized
          ? [input.rawPartNumber.trim()]
          : [],
    },
  });
}

export function withFreshness<
  T extends { lastConfirmedAt: Date; unitPrice: Prisma.Decimal | null }
>(item: T) {
  return {
    ...item,
    unitPrice: item.unitPrice ? Number(item.unitPrice) : null,
    freshnessLabel: computeFreshnessLabel(item.lastConfirmedAt),
  };
}

export function parseCondition(raw?: string | null): PartCondition {
  const upper = (raw ?? "NEW").trim().toUpperCase();
  if (upper === "REFURBISHED") return PartCondition.REFURBISHED;
  if (upper === "USED") return PartCondition.USED;
  return PartCondition.NEW;
}
