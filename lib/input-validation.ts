export const MAX_PROFILE_BIO_WORDS = 5000;
export const MAX_PROFILE_BIO_LENGTH = 100000;
export const MAX_USERNAME_GRAPHEMES = 24;

export function normalizeEmail(value: string): string {
  return value.normalize("NFKC").trim().toLowerCase();
}

/** Accept standard email addresses, including Apple Hide My Email relay addresses. */
export function isValidEmail(value: string): boolean {
  const email = normalizeEmail(value);
  if (!email || email.length > 254 || /\s/.test(email)) return false;
  const at = email.lastIndexOf("@");
  if (at <= 0 || at === email.length - 1) return false;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  return local.length <= 64 && domain.includes(".") &&
    !domain.startsWith(".") && !domain.endsWith(".") &&
    !domain.includes("..") && /^[^@]+$/.test(local) &&
    domain.split(".").every(label => label.length > 0 && label.length <= 63 && /^[a-z0-9-]+$/i.test(label));
}

export function isUsablePassword(value: string): boolean {
  return value.length >= 6 && value.trim().length > 0;
}

export function countWords(value: string): number {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/u).length : 0;
}

export function normalizeUsername(value: string): string {
  return value.normalize("NFC").trim();
}

/** Counts visible Unicode characters (graphemes), so joined emoji count as one. */
export function countUsernameCharacters(value: string): number {
  const Segmenter = (Intl as any).Segmenter;
  if (typeof Segmenter === "function") {
    return Array.from(new Segmenter(undefined, { granularity: "grapheme" }).segment(value)).length;
  }
  return Array.from(value).length;
}
