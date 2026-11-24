import { describe, expect, it } from "vitest";
import {
  buildSummary,
  compare,
  llmCostUsd,
  loadRatio,
  loadTrend,
  looksLikeRace,
  raceClassFor,
  readiness,
  trendMeaning,
  trendSentence,
  weeklyAverages,
} from "./dashboard";

describe("readiness", () => {
  it("combines HRV status and sleep score", () => {
    expect(readiness("BALANCED", 85).label).toBe("Well recovered");
    expect(readiness("BALANCED", 70)).toMatchObject({ label: "Moderately recovered", reason: "Fair sleep" });
    expect(readiness("UNBALANCED", 82)).toMatchObject({
      label: "Moderately recovered",
      reason: "HRV outside your baseline",
    });
    expect(readiness("UNBALANCED", 50).label).toBe("Low recovery");
    expect(readiness("LOW", 90).label).toBe("Low recovery");
    expect(readiness(null, null).tone).toBe("neutral");
  });
});

describe("loadRatio", () => {
  it("compares the last 7 days with the 28-day weekly average", () => {
    expect(loadRatio(400, 1600)).toMatchObject({ ratio: 1, band: "Productive range" });
    expect(loadRatio(200, 1600).band).toBe("Below your usual load");
    expect(loadRatio(560, 1600).band).toBe("High, watch recovery");
    expect(loadRatio(800, 1600).band).toBe("Spike, injury risk");
    expect(loadRatio(100, 0).ratio).toBeNull();
  });
});

describe("races", () => {
  it("matches standard distances with GPS tolerance", () => {
    expect(raceClassFor("run", 42800)?.label).toBe("Marathon");
    expect(raceClassFor("run", 21300)?.label).toBe("Half marathon");
    expect(raceClassFor("run", 15000)).toBeNull();
    expect(raceClassFor("strength", 5000)).toBeNull();
  });

  it("suggests races from Garmin's tag or a race-like name at a standard distance", () => {
    expect(looksLikeRace({ sport: "run", distanceM: 42800, name: "Morning run", eventType: "race" })).toBe(true);
    expect(looksLikeRace({ sport: "run", distanceM: 21250, name: "Medio Maratón CDMX", eventType: null })).toBe(true);
    expect(looksLikeRace({ sport: "run", distanceM: 10050, name: "10K Nike", eventType: null })).toBe(true);
    expect(looksLikeRace({ sport: "run", distanceM: 10050, name: "Easy run", eventType: null })).toBe(false);
    expect(looksLikeRace({ sport: "run", distanceM: 15000, name: "Trail race", eventType: null })).toBe(false);
  });
});

describe("compare", () => {
  it("classifies changes by which direction is good", () => {
    expect(compare(80, 75, "up")).toMatchObject({ delta: 5, direction: "up", tone: "success" });
    expect(compare(50, 46, "down")).toMatchObject({ direction: "up", tone: "warning" });
    expect(compare(47, 47.4, "down", 0.5)).toMatchObject({ direction: "flat", tone: "neutral" });
    expect(compare(6, 4, "none").tone).toBe("neutral");
    expect(compare(null, 4, "up").delta).toBeNull();
  });
});

describe("loadTrend", () => {
  it("describes the 7-day load change in words", () => {
    expect(loadTrend(500, 400).label).toBe("Rising");
    expect(loadTrend(300, 400).label).toBe("Easing off");
    expect(loadTrend(410, 400).label).toBe("Steady");
    expect(loadTrend(100, 0).label).toBe("Building up");
  });
});

describe("buildSummary", () => {
  it("writes a readable sentence from the numbers", () => {
    expect(
      buildSummary({
        rangeLabel: "last 4 weeks",
        weeklyHours: 6.5,
        topSport: "run",
        loadBand: "Productive range",
        loadTrend: "Rising",
        sleepHours: 7.2,
        sleepScore: 78,
        sleepScoreDelta: 3,
        restingHr: 47,
        restingHrTrend: "flat",
      }),
    ).toBe(
      "Over the last 4 weeks you trained 6h 30m a week, mostly running. Load is rising and in the productive range. You slept 7h 12m a night with a score of 78 (up 3 from before). Resting heart rate is steady at 47 bpm.",
    );
  });
});

describe("trendSentence and trendMeaning", () => {
  it("explains the change against the previous period", () => {
    const down = compare(35, 49, "down");
    expect(trendSentence(down, "14", "4w")).toBe("Down 14 vs the previous 4 weeks");
    expect(trendMeaning("stress", down)).toBe("Calmer than before");
    expect(trendSentence(compare(65, 65.2, "up", 0.5), "0", "7d")).toBe("About the same as the previous 7 days");
    expect(trendSentence(compare(null, 1, "up"), "", "1y")).toBe("Nothing to compare with yet");
    expect(trendMeaning("sleep", compare(null, 1, "up"))).toBeNull();
  });
});

describe("weeklyAverages", () => {
  it("groups days into ISO weeks and averages non-null values", () => {
    const rows = [
      { day: "2026-11-16", steps: 1000, score: null },
      { day: "2026-11-22", steps: 3000, score: 80 },
      { day: "2026-11-23", steps: 5000, score: null },
    ];
    expect(weeklyAverages(rows, ["steps", "score"])).toEqual([
      { day: "2026-11-16", steps: 2000, score: 80 },
      { day: "2026-11-23", steps: 5000, score: null },
    ]);
  });
});

describe("llmCostUsd", () => {
  it("prices Haiku 5.5 per million tokens", () => {
    expect(llmCostUsd("claude-haiku-5-5", 2000, 300)).toBeCloseTo(0.00035, 8);
  });
});
