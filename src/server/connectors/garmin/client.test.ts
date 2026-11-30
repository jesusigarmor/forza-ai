import { describe, expect, it } from "vitest";
import { GarminApiError, parseTokenResponse } from "./client";

const now = 1_700_000_000_000;

describe("parseTokenResponse", () => {
  it("reads the OAuth2 shape", () => {
    expect(parseTokenResponse({ access_token: "abc", expires_in: 3600 }, now)).toEqual({
      accessToken: "abc",
      expiresAt: now + 3_600_000,
    });
  });

  it("accepts camelCase and absolute expiry", () => {
    expect(parseTokenResponse({ accessToken: "abc", expiresAt: 1_700_000_500 }, now).expiresAt).toBe(1_700_000_500_000);
    expect(parseTokenResponse({ token: "abc", expiration: "2026-11-25T00:00:00Z" }, now).expiresAt).toBe(
      Date.parse("2026-11-25T00:00:00Z"),
    );
  });

  it("defaults to 24 hours when no expiry is given", () => {
    expect(parseTokenResponse({ access_token: "abc" }, now).expiresAt).toBe(now + 24 * 3_600_000);
  });

  it("accepts a bare token returned as plain text", () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.payload.signature";
    expect(parseTokenResponse(token, now)).toEqual({ accessToken: token, expiresAt: now + 24 * 3_600_000 });
    expect(parseTokenResponse(`"${token}"`, now).accessToken).toBe(token);
    expect(parseTokenResponse('{"access_token":"abc","expires_in":60}', now).expiresAt).toBe(now + 60_000);
  });

  it("fails clearly on an unexpected shape", () => {
    expect(() => parseTokenResponse("<html>error</html>", now)).toThrow(GarminApiError);
    expect(() => parseTokenResponse({ foo: 1 }, now)).toThrow(GarminApiError);
  });
});
