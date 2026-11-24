import { describe, expect, it } from "vitest";
import { addDays, chunkLabel, planBackfill, planDelta, RANGED_TYPES, WINDOW_DAYS, windows } from "./plan";

describe("dates", () => {
  it("adds days across months and years", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
});

describe("windows", () => {
  it("covers the range exactly, newest first, with no gaps or overlaps", () => {
    const result = windows("2025-11-25", "2026-11-24");
    expect(result[0]?.to).toBe("2026-11-24");
    expect(result.at(-1)?.from).toBe("2025-11-25");
    for (let i = 1; i < result.length; i++) {
      expect(addDays(result[i]?.to ?? "", 1)).toBe(result[i - 1]?.from);
    }
    const days = result.reduce((sum, w) => sum + (Date.parse(w.to) - Date.parse(w.from)) / 86_400_000 + 1, 0);
    expect(days).toBe(365);
    expect(result.every((w) => (Date.parse(w.to) - Date.parse(w.from)) / 86_400_000 + 1 <= WINDOW_DAYS)).toBe(true);
  });

  it("returns one short window for a small range and none for an empty one", () => {
    expect(windows("2026-11-20", "2026-11-24")).toEqual([{ from: "2026-11-20", to: "2026-11-24" }]);
    expect(windows("2026-11-25", "2026-11-24")).toEqual([]);
  });
});

describe("planBackfill", () => {
  it("starts with HR zones, then every data type per window", () => {
    const plan = planBackfill("2025-11-25", "2026-11-24");
    expect(plan[0]?.type).toBe("hr_zones");
    expect(plan).toHaveLength(1 + windows("2025-11-25", "2026-11-24").length * RANGED_TYPES.length);
    expect(plan.slice(1, 6).map((c) => c.type)).toEqual(RANGED_TYPES);
  });
});

describe("planDelta", () => {
  it("re-fetches a 2-day overlap from where each type stopped", () => {
    const plan = planDelta({ activities: "2026-11-20", sleep: "2026-11-23" }, "2026-11-24");
    expect(plan.find((c) => c.type === "activities")).toEqual({
      type: "activities",
      from: "2026-11-18",
      to: "2026-11-24",
    });
    expect(plan.find((c) => c.type === "sleep")).toEqual({ type: "sleep", from: "2026-11-21", to: "2026-11-24" });
  });

  it("fetches the last window for types never synced", () => {
    const hrv = planDelta({}, "2026-11-24").find((c) => c.type === "hrv");
    expect(hrv).toEqual({ type: "hrv", from: addDays("2026-11-24", -(WINDOW_DAYS - 1)), to: "2026-11-24" });
  });
});

describe("chunkLabel", () => {
  it("names the data type and month", () => {
    expect(chunkLabel({ type: "sleep", from: "2025-10-01", to: "2025-10-28" })).toBe("Sleep · Oct 2025");
    expect(chunkLabel({ type: "hr_zones", from: "2026-11-24", to: "2026-11-24" })).toBe("Heart rate zones");
  });
});
