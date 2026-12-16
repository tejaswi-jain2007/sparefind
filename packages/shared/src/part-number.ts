const KNOWN_BRAND_PREFIXES = [
  "SKF",
  "FAG",
  "NTN",
  "NSK",
  "TIMKEN",
  "INA",
  "KOYO",
  "NACHI",
  "SMC",
  "FESTO",
  "OMRON",
  "SIEMENS",
  "SCHNEIDER",
  "ABB",
  "GATES",
  "FENNER",
  "PARKER",
  "DANFOSS",
];

/**
 * Normalizes a part number by uppercasing, stripping known leading brand prefixes,
 * and removing spaces, dashes, slashes, and underscores (FR-INV-04).
 */
export function normalizePartNumber(raw: string): string {
  let cleaned = raw.trim().toUpperCase();

  for (const brand of KNOWN_BRAND_PREFIXES) {
    const prefixPattern = new RegExp(`^${brand}[\\s\\-_/]+`, "i");
    if (prefixPattern.test(cleaned)) {
      cleaned = cleaned.replace(prefixPattern, "");
      break;
    }
  }

  return cleaned.replace(/[\s\-_/]+/g, "");
}
