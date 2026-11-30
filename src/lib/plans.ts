import { z } from "zod";

/**
 * Workouts and plans built by the coach. One zod schema per sport (stored as jsonb with a
 * schema version), shared by the coach's propose_plan tool, the API and the UI.
 */
export const PLAN_SCHEMA_VERSION = 1;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD");
const note = z.string().max(200).optional();

/** Run or bike step: by time or distance, with a plain target ("Z2", "5:10/km", "200-220 W", "RPE 7"). */
export const enduranceStepSchema = z.object({
  kind: z.enum(["warmup", "steady", "interval", "recovery", "cooldown"]),
  repeat: z.number().int().min(1).max(30).optional().describe("Times to repeat this step (intervals)"),
  duration_min: z.number().positive().max(600).optional(),
  distance_km: z.number().positive().max(300).optional(),
  target: z.string().max(40).optional().describe('Intensity, e.g. "Z2", "Z4", "5:10/km", "200-220 W"'),
  note,
});

export const swimSetSchema = z.object({
  kind: z.enum(["warmup", "main", "drill", "kick", "pull", "cooldown"]),
  reps: z.number().int().min(1).max(50),
  distance_m: z.number().int().positive().max(5000).describe("Distance of one rep in metres"),
  stroke: z.enum(["free", "back", "breast", "fly", "im", "choice"]).default("free"),
  rest_s: z.number().int().min(0).max(600).optional(),
  target: z.string().max(40).optional().describe('e.g. "1:55/100m", "easy", "RPE 8"'),
  note,
});

export const exerciseSchema = z.object({
  name: z.string().min(1).max(60),
  sets: z.number().int().min(1).max(12),
  reps: z.string().max(20).describe('Reps per set, e.g. "8", "8-10", "30 s"'),
  weight: z.string().max(30).optional().describe('e.g. "60 kg", "bodyweight", "RPE 8"'),
  rest_s: z.number().int().min(0).max(600).optional(),
  muscle_group: z.enum(["legs", "glutes", "back", "chest", "shoulders", "arms", "core", "full_body"]).optional(),
  note,
});

const base = {
  name: z.string().min(1).max(60),
  summary: z.string().max(200).optional().describe("One line: purpose of the session"),
  duration_min: z.number().positive().max(600).optional().describe("Expected total duration"),
};

const runWorkout = z.object({ sport: z.literal("run"), ...base, steps: z.array(enduranceStepSchema).min(1).max(20) });
const bikeWorkout = z.object({ sport: z.literal("bike"), ...base, steps: z.array(enduranceStepSchema).min(1).max(20) });
const swimWorkout = z.object({
  sport: z.literal("swim"),
  ...base,
  pool_length_m: z.number().int().positive().max(100).optional(),
  sets: z.array(swimSetSchema).min(1).max(20),
});
const strengthWorkout = z.object({
  sport: z.literal("strength"),
  ...base,
  exercises: z.array(exerciseSchema).min(1).max(15),
});
const restDay = z.object({ sport: z.literal("rest"), ...base });

export const workoutSchema = z.discriminatedUnion("sport", [
  runWorkout,
  bikeWorkout,
  swimWorkout,
  strengthWorkout,
  restDay,
]);
export type Workout = z.infer<typeof workoutSchema>;
export type PlanSport = Workout["sport"];

/**
 * A plan item is a workout plus when it happens. Kept flat (no nested "workout" object) because
 * smaller models fill flat tool inputs far more reliably.
 */
const when = {
  date: isoDate.optional().describe("Scheduled day (YYYY-MM-DD); omit for templates done any week"),
  day_label: z.string().max(30).optional().describe('For undated templates, e.g. "Day A", "Week 1 · Tue"'),
};
export const planItemSchema = z.discriminatedUnion("sport", [
  runWorkout.extend(when),
  bikeWorkout.extend(when),
  swimWorkout.extend(when),
  strengthWorkout.extend(when),
  restDay.extend(when),
]);
export type PlanItem = z.infer<typeof planItemSchema>;

/** The workout part of a plan item (what gets stored). */
export function itemWorkout(item: PlanItem): Workout {
  const { date: _date, day_label: _label, ...workout } = item;
  return workout as Workout;
}

export const planSchema = z.object({
  name: z.string().min(1).max(80),
  goal: z.string().max(240).optional().describe("What this plan is for, in one sentence"),
  items: z.array(planItemSchema).min(1).max(84),
});
export type Plan = z.infer<typeof planSchema>;

// ─── Validation rules (beyond the schema) ────────────────────────────────────

export type PlanContext = {
  today: string;
  /** Usual weekly training hours (recent average); null when unknown */
  usualWeeklyHours: number | null;
  /** The computed training status key, e.g. "overreaching" */
  status?: string;
};

const HARD = /z4|z5|threshold|vo2|max|sprint|race|rpe ?(8|9|10)/i;

/** Estimated minutes of a workout: explicit duration, else the sum of its timed steps. */
export function workoutMinutes(w: Workout): number {
  if (w.duration_min) return w.duration_min;
  if (w.sport === "run" || w.sport === "bike") {
    return w.steps.reduce((sum, s) => sum + (s.duration_min ?? 0) * (s.repeat ?? 1), 0);
  }
  if (w.sport === "strength") return w.exercises.reduce((sum, e) => sum + e.sets * 3, 0);
  if (w.sport === "swim") return w.sets.reduce((sum, s) => sum + (s.reps * s.distance_m) / 40, 0);
  return 0;
}

/** True when a session has hard intensity (Z4+, threshold, VO2, sprints, RPE 8+). */
export function isHard(w: Workout): boolean {
  if (w.sport === "run" || w.sport === "bike")
    return w.steps.some((s) => s.kind === "interval" && HARD.test(s.target ?? ""));
  if (w.sport === "swim") return w.sets.some((s) => s.kind === "main" && HARD.test(s.target ?? ""));
  return false;
}

const dayDiff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/**
 * Coaching rules checked in code after the schema: violations go back to the model to fix.
 * Kept deliberately small and explainable.
 */
export function validatePlan(plan: Plan, ctx: PlanContext): string[] {
  const issues: string[] = [];
  const dated = plan.items
    .filter((i): i is typeof i & { date: string } => Boolean(i.date))
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const i of dated) {
    if (i.date < ctx.today) issues.push(`${i.name}: ${i.date} is in the past; schedule from ${ctx.today} on.`);
    if (dayDiff(ctx.today, i.date) > 120) issues.push(`${i.name}: ${i.date} is more than 120 days ahead.`);
  }
  for (const i of plan.items) {
    const w = i;
    if ((w.sport === "run" || w.sport === "bike") && w.steps.some((s) => !s.duration_min && !s.distance_km)) {
      issues.push(`${w.name}: every step needs a duration or a distance.`);
    }
  }

  // No two hard sessions on consecutive days.
  const hardDays = dated.filter((i) => isHard(i));
  for (let k = 1; k < hardDays.length; k++) {
    const prev = hardDays[k - 1];
    const cur = hardDays[k];
    if (prev && cur && dayDiff(prev.date, cur.date) === 1) {
      issues.push(
        `Hard sessions on consecutive days (${prev.date} and ${cur.date}); put an easy day or rest between them.`,
      );
    }
  }

  // Same muscle group not on consecutive days.
  const strength = dated.filter((i) => i.sport === "strength");
  for (let k = 1; k < strength.length; k++) {
    const prev = strength[k - 1];
    const cur = strength[k];
    if (!prev || !cur || dayDiff(prev.date, cur.date) !== 1) continue;
    const groups = (w: Workout) =>
      new Set(w.sport === "strength" ? w.exercises.map((e) => e.muscle_group).filter(Boolean) : []);
    const a = groups(prev);
    const shared = [...groups(cur)].filter((g) => a.has(g) && g !== "core");
    if (shared.length)
      issues.push(
        `Same muscle groups (${shared.join(", ")}) on ${prev.date} and ${cur.date}; leave 48 h between them.`,
      );
  }

  // Volume consistent with history: no planned week above 130% of the usual week (+1 h of margin).
  if (ctx.usualWeeklyHours != null && dated.length) {
    const byWeek = new Map<string, number>();
    for (const i of dated) {
      const week = Math.floor(dayDiff(dated[0]?.date ?? i.date, i.date) / 7);
      byWeek.set(String(week), (byWeek.get(String(week)) ?? 0) + workoutMinutes(i) / 60);
    }
    const cap = ctx.usualWeeklyHours * 1.3 + 1;
    for (const [week, hours] of byWeek) {
      if (hours > cap) {
        issues.push(
          `Week ${Number(week) + 1} has ${hours.toFixed(1)} h, more than 130% of the usual ${ctx.usualWeeklyHours.toFixed(1)} h/week; ramp up more gradually.`,
        );
      }
    }
  }

  // Recovery-aware: when overreaching or recovery is lagging, no hard sessions in the first 3 days.
  if (ctx.status === "overreaching" || ctx.status === "strained") {
    const early = hardDays.filter((i) => dayDiff(ctx.today, i.date) < 3);
    if (early.length) issues.push("Recovery is low right now: keep the next 3 days easy (no Z4+ intervals).");
  }
  return issues;
}
