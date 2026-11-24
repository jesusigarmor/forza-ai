import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

// No 0/O/1/I/L so codes are easy to read out loud or type from a phone.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** e.g. FORZA-7K2Q-M9XD */
export function generateInviteCode(): string {
  const group = () => Array.from({ length: 4 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
  return `FORZA-${group()}-${group()}`;
}

/** Accepts "forza 7k2q m9xd", "7K2QM9XD", etc. */
export function normalizeInviteCode(input: string): string {
  const raw = input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/^FORZA/, "");
  return raw.length === 8 ? `FORZA-${raw.slice(0, 4)}-${raw.slice(4)}` : input.trim().toUpperCase();
}

export function generateUrlToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Codes and tokens are stored only as SHA-256 hashes. */
export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** `value.signature` with HMAC-SHA256, for small values kept in cookies. */
export function sign(value: string, secret: string): string {
  const signature = createHmac("sha256", secret).update(value).digest("base64url");
  return `${value}.${signature}`;
}

export function verifySigned(signed: string | null | undefined, secret: string): string | null {
  if (!signed) return null;
  const dot = signed.lastIndexOf(".");
  if (dot <= 0) return null;
  const value = signed.slice(0, dot);
  const expected = Buffer.from(sign(value, secret));
  const actual = Buffer.from(signed);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  return value;
}
