import { describe, expect, it } from "vitest";
import { isHard, type Plan, planSchema, validatePlan, workoutMinutes } from "./plans";

const run = (name: string, target = "Z2") => ({
  sport: "run" as const,
  name,
  steps: [
    { kind: "warmup" as const, duration_min: 10, target: "Z1" },
    { kind: "interval" as const, repeat: 4, duration_min: 5, target },
    { kind: "cooldown" as const, duration_min: 10 },
  ],
});
const ctx = { today: "2026-11-25", usualWeeklyHours: 5 };

describe("plan schema", () => {
  it("accepts every sport and rejects empty workouts", () => {
    const plan = planSchema.parse({
      name: "Week",
      items: [
        { date: "2026-11-26", ...run("Easy run") },
        { date: "2026-11-27", sport: "swim", name: "Swim", sets: [{ kind: "main", reps: 4, distance_m: 100 }] },
        { day_label: "Day A", sport: "strength", name: "Legs", exercises: [{ name: "Squat", sets: 3, reps: "8" }] },
      ],
    });
    expect(plan.items).toHaveLength(3);
    expect(() => planSchema.parse({ name: "x", items: [{ sport: "run", name: "x", steps: [] }] })).toThrow();
  });
});

describe("validatePlan", () => {
  it("flags past dates, back-to-back hard days and missing step lengths", () => {
    const plan: Plan = {
      name: "Block",
      items: [
        { date: "2026-11-20", ...run("Old") },
        { date: "2026-11-26", ...run("Threshold", "Z4") },
        { date: "2026-11-27", ...run("VO2", "Z5") },
        { date: "2026-11-28", ...{ sport: "bike", name: "Ride", steps: [{ kind: "steady", target: "Z2" }] } },
      ],
    };
    const issues = validatePlan(plan, ctx);
    expect(issues.some((i) => i.includes("in the past"))).toBe(true);
    expect(issues.some((i) => i.includes("consecutive days"))).toBe(true);
    expect(issues.some((i) => i.includes("duration or a distance"))).toBe(true);
  });

  it("caps weekly volume against the usual week and protects recovery", () => {
    const long = { ...run("Long"), duration_min: 300 };
    expect(
      validatePlan(
        {
          name: "x",
          items: [
            { date: "2026-11-26", ...long },
            { date: "2026-11-27", ...long },
          ],
        },
        ctx,
      ).some((i) => i.includes("130%")),
    ).toBe(true);
    expect(
      validatePlan(
        { name: "x", items: [{ date: "2026-11-26", ...run("Hard", "Z4") }] },
        { ...ctx, status: "overreaching" },
      ).length,
    ).toBe(1);
    expect(validatePlan({ name: "x", items: [{ date: "2026-11-26", ...run("Easy") }] }, ctx)).toEqual([]);
  });

  it("estimates minutes and intensity", () => {
    expect(workoutMinutes(run("x"))).toBe(40);
    expect(isHard(run("x", "Z4"))).toBe(true);
    expect(isHard(run("x", "Z2"))).toBe(false);
  });
});
