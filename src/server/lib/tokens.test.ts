import { describe, expect, it } from "vitest";
import { generateInviteCode, normalizeInviteCode, sign, verifySigned } from "./tokens";

describe("invite codes", () => {
  it("generates readable codes without ambiguous characters", () => {
    for (let i = 0; i < 50; i++) {
      expect(generateInviteCode()).toMatch(/^FORZA-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    }
  });

  it("normalizes what people type", () => {
    expect(normalizeInviteCode("forza 7k2q m9xd")).toBe("FORZA-7K2Q-M9XD");
    expect(normalizeInviteCode("7K2QM9XD")).toBe("FORZA-7K2Q-M9XD");
    expect(normalizeInviteCode(" FORZA-7K2Q-M9XD ")).toBe("FORZA-7K2Q-M9XD");
  });
});

describe("signed values", () => {
  it("verifies what it signed and rejects tampering", () => {
    const signed = sign("invite-id", "secret");
    expect(verifySigned(signed, "secret")).toBe("invite-id");
    expect(verifySigned(signed, "other-secret")).toBeNull();
    expect(verifySigned(signed.replace("invite-id", "invite-xx"), "secret")).toBeNull();
    expect(verifySigned(undefined, "secret")).toBeNull();
  });
});
