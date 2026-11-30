import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decrypt, decryptJson, encrypt, encryptJson } from "./crypto";

const key = randomBytes(32).toString("base64");

describe("crypto (AES-256-GCM)", () => {
  it("round-trips text and JSON", () => {
    expect(decrypt(encrypt("garmin-key-123", key), key)).toBe("garmin-key-123");
    expect(decryptJson(encryptJson({ apiKey: "k", n: 1 }, key), key)).toEqual({ apiKey: "k", n: 1 });
  });

  it("uses a fresh IV every time", () => {
    expect(encrypt("same", key)).not.toBe(encrypt("same", key));
  });

  it("rejects a tampered payload", () => {
    const [iv, tag, data] = encrypt("secret", key).split(".");
    const flipped = Buffer.from(data ?? "", "base64url");
    flipped[0] = (flipped[0] ?? 0) ^ 1;
    expect(() => decrypt([iv, tag, flipped.toString("base64url")].join("."), key)).toThrow();
  });

  it("rejects the wrong key and malformed keys", () => {
    const other = randomBytes(32).toString("base64");
    expect(() => decrypt(encrypt("secret", key), other)).toThrow();
    expect(() => encrypt("x", Buffer.from("short").toString("base64"))).toThrow(/32 bytes/);
  });
});
