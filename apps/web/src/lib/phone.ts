/**
 * Normalizes Indian phone numbers to +91XXXXXXXXXX format.
 */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+${digits}`;
  }
  if (raw.trim().startsWith("+")) {
    return `+${digits}`;
  }
  return `+${digits}`;
}

export function isValidPhone(normalized: string): boolean {
  return /^\+\d{10,15}$/.test(normalized);
}
