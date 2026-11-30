import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * AES-256-GCM authenticated encryption for secrets at rest (users' Garmin API keys).
 * Output format: base64url(iv).base64url(authTag).base64url(ciphertext)
 * GCM's auth tag means any tampering with the stored value makes decryption fail.
 */
const IV_BYTES = 12; // recommended nonce size for GCM

function parseKey(base64Key: string): Buffer {
  const key = Buffer.from(base64Key, "base64");
  if (key.length !== 32) {
    throw new Error("ENCRYPTION_KEY must be 32 bytes, base64-encoded (generate: openssl rand -base64 32)");
  }
  return key;
}

export function encrypt(plaintext: string, base64Key: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", parseKey(base64Key), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((b) => b.toString("base64url")).join(".");
}

export function decrypt(payload: string, base64Key: string): string {
  const [iv, tag, ciphertext] = payload.split(".").map((part) => Buffer.from(part, "base64url"));
  if (!iv || !tag || !ciphertext) throw new Error("Malformed encrypted payload");
  const decipher = createDecipheriv("aes-256-gcm", parseKey(base64Key), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function encryptJson(value: unknown, base64Key: string): string {
  return encrypt(JSON.stringify(value), base64Key);
}

export function decryptJson<T>(payload: string, base64Key: string): T {
  return JSON.parse(decrypt(payload, base64Key)) as T;
}
