import { describe, expect, it } from "vitest";
import { type ActivityInput, buildActivityView, humanize } from "./activity-metrics";

const base: ActivityInput = {
  sport: "run",
  typeKey: "running",
  distanceM: 10_000,
  durationS: 3000,
  movingS: 3000,
  avgHr: 150,
  maxHr: 170,
  calories: 600,
  elevationGainM: null,
  trainingLoad: 120,
  aerobicTe: 3.2,
  anaerobicTe: 1.1,
  hrZoneSeconds: [0, 600, 1800, 600, 0],
  raw: {},
};

const labels = (view: ReturnType<typeof buildActivityView>) => view.sections.flatMap((s) => s.rows.map((r) => r.label));

describe("buildActivityView", () => {
  it("never shows elevation or distance for strength", () => {
    const view = buildActivityView(
      {
        ...base,
        sport: "strength",
        typeKey: "strength_training",
        distanceM: null,
        elevationGainM: null,
        raw: {
          activeSets: 12,
          totalReps: 96,
          trainingEffectLabel: "UNKNOWN",
          summarizedExerciseSets: [
            { category: "BENCH_PRESS", sets: 4, reps: 32, maxWeight: 60000 },
            { category: "SQUAT", sets: 5, reps: 40, maxWeight: 0 },
            { category: "UNKNOWN", sets: 0 },
          ],
        },
      },
      "metric",
    );
    expect(view.headline).toEqual({ value: "50:00", detail: "12 sets · 96 reps" });
    expect(labels(view)).not.toContain("Elevation gain");
    expect(labels(view)).not.toContain("Primary benefit"); // UNKNOWN is hidden
    expect(view.exercises).toEqual([
      { name: "Squat", sets: 5, reps: 40, weight: null },
      { name: "Bench press", sets: 4, reps: 32, weight: "60 kg" },
    ]);
  });

  it("shows running metrics only when present (treadmill: no elevation)", () => {
    const view = buildActivityView(
      {
        ...base,
        typeKey: "treadmill_running",
        raw: { averageRunningCadenceInStepsPerMinute: 172, avgStrideLength: 116, fastestSplit_5000: 1440 },
      },
      "metric",
    );
    expect(view.headline).toEqual({ value: "10.00 km", detail: "50:00 · 5:00 /km" });
    expect(labels(view)).toEqual(
      expect.arrayContaining(["Heart rate", "Training effect", "Cadence", "Stride length", "5 km"]),
    );
    expect(labels(view)).not.toContain("Elevation gain");
    expect(labels(view)).not.toContain("Power");
    expect(view.sections.find((s) => s.title === "Best efforts")?.rows).toEqual([{ label: "5 km", value: "24:00" }]);
  });

  it("shows swim-specific metrics", () => {
    const view = buildActivityView(
      {
        ...base,
        sport: "swim",
        typeKey: "lap_swimming",
        distanceM: 2000,
        raw: { poolLength: 2500, activeLengths: 80, averageSwolf: 39 },
      },
      "metric",
    );
    expect(view.headline.value).toBe("2,000 m");
    expect(view.sections.find((s) => s.title === "Swimming")?.rows).toEqual([
      { label: "Pool", value: "25 m" },
      { label: "Lengths", value: "80" },
      { label: "SWOLF", value: "39" },
    ]);
  });

  it("drops empty sections and zone bars", () => {
    const view = buildActivityView({ ...base, sport: "bike", hrZoneSeconds: [0, 0, 0, 0, 0], raw: {} }, "metric");
    expect(view.sections.map((s) => s.title)).toEqual(["Effort"]);
    expect(view.zones).toBeNull();
  });
});

describe("humanize", () => {
  it("turns Garmin keys into readable labels", () => {
    expect(humanize("LACTATE_THRESHOLD")).toBe("Lactate threshold");
  });
});
