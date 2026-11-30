/** Pure dashboard logic shared by server and client (and unit-tested). */

import { formatDistance, formatDuration, formatElevation, type Units } from "./format";

export const DASHBOARD_RANGES = ["7d", "4w", "12w", "6m", "1y"] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number];
export const RANGE_DAYS: Record<DashboardRange, number> = { "7d": 7, "4w": 28, "12w": 84, "6m": 182, "1y": 365 };
export const RANGE_LABEL: Record<DashboardRange, string> = {
  "7d": "7d",
  "4w": "4w",
  "12w": "12w",
  "6m": "6m",
  "1y": "1y",
};

// ─── Chart shades (grayscale design: identity comes from labels and legends) ──

export const SPORT_SHADES: Record<string, string> = {
  run: "#e5e5e5",
  bike: "#a3a3a3",
  swim: "#6b6b6b",
  strength: "#404040",
  other: "#2e2e2e",
};

export const SLEEP_STAGES = [
  { key: "deep", name: "Deep", color: "#e5e5e5" },
  { key: "rem", name: "REM", color: "#a3a3a3" },
  { key: "light", name: "Light", color: "#6b6b6b" },
  { key: "awake", name: "Awake", color: "#404040" },
] as const;

// ─── Readiness ───────────────────────────────────────────────────────────────

export type Readiness = { label: string; tone: "success" | "warning" | "danger" | "neutral"; reason: string | null };

/**
 * A simple, explainable verdict from last night's HRV status and sleep score.
 * (Garmin's own Training Readiness isn't available in the Personal API.)
 */
export function readiness(hrvStatus: string | null, sleepScore: number | null): Readiness {
  if (!hrvStatus && sleepScore == null) return { label: "No data from last night", tone: "neutral", reason: null };
  const hrvLow = hrvStatus === "LOW" || hrvStatus === "POOR";
  const hrvOff = hrvStatus === "UNBALANCED";
  const sleepPoor = sleepScore != null && sleepScore < 60;
  const sleepFair = sleepScore != null && sleepScore < 75;
  if (hrvLow || (hrvOff && sleepPoor)) {
    return { label: "Low recovery", tone: "danger", reason: hrvLow ? "HRV is low" : "HRV unbalanced and poor sleep" };
  }
  if (hrvOff || sleepPoor || sleepFair) {
    return {
      label: "Moderately recovered",
      tone: "warning",
      reason: hrvOff ? "HRV outside your baseline" : sleepPoor ? "Poor sleep" : "Fair sleep",
    };
  }
  return { label: "Well recovered", tone: "success", reason: null };
}

// ─── Training load ───────────────────────────────────────────────────────────

/** Acute (7-day sum) vs chronic (28-day sum ÷ 4) load; ~0.8–1.3 is the usual "productive" band. */
export function loadRatio(
  acute7: number,
  chronic28: number,
): { ratio: number | null; band: string; tone: Readiness["tone"] } {
  const chronicWeekly = chronic28 / 4;
  if (chronicWeekly <= 0) return { ratio: null, band: "Not enough history", tone: "neutral" };
  const ratio = acute7 / chronicWeekly;
  if (ratio < 0.8) return { ratio, band: "Below your usual load", tone: "neutral" };
  if (ratio <= 1.3) return { ratio, band: "Productive range", tone: "success" };
  if (ratio <= 1.5) return { ratio, band: "High, watch recovery", tone: "warning" };
  return { ratio, band: "Spike, injury risk", tone: "danger" };
}

// ─── Personal bests ──────────────────────────────────────────────────────────

export type BestDefinition = {
  key: string;
  sport: "run" | "bike" | "swim";
  label: string;
  /** Field inside the Garmin activity payload */
  field: string;
  /** "min" = fastest time wins; "max" = highest value wins */
  better: "min" | "max";
  unit: "time" | "watts" | "meters" | "elevation" | "speed";
  /** Selector group and the short label shown on its pill */
  group: "Distance" | "Power" | "Records";
  short: string;
};

export const BESTS: BestDefinition[] = [
  best("run_1k", "run", "1 km", "fastestSplit_1000", "min", "time", "Distance", "1 km"),
  best("run_mile", "run", "1 mile", "fastestSplit_1609", "min", "time", "Distance", "Mile"),
  best("run_5k", "run", "5 km", "fastestSplit_5000", "min", "time", "Distance", "5 km"),
  best("run_10k", "run", "10 km", "fastestSplit_10000", "min", "time", "Distance", "10 km"),
  best("run_half", "run", "Half marathon", "fastestSplit_21098", "min", "time", "Distance", "Half"),
  best("run_marathon", "run", "Marathon", "fastestSplit_42195", "min", "time", "Distance", "Marathon"),
  best("bike_p5s", "bike", "5 s power", "maxAvgPower_5", "max", "watts", "Power", "5 s"),
  best("bike_p1m", "bike", "1 min power", "maxAvgPower_60", "max", "watts", "Power", "1 min"),
  best("bike_p5m", "bike", "5 min power", "maxAvgPower_300", "max", "watts", "Power", "5 min"),
  best("bike_p20m", "bike", "20 min power", "maxAvgPower_1200", "max", "watts", "Power", "20 min"),
  best("bike_p60m", "bike", "60 min power", "maxAvgPower_3600", "max", "watts", "Power", "60 min"),
  best("bike_40k", "bike", "40 km", "fastestSplit_40000", "min", "time", "Distance", "40 km"),
  best("bike_longest", "bike", "Longest ride", "distance", "max", "meters", "Records", "Longest"),
  best("bike_climb", "bike", "Biggest climb", "elevationGain", "max", "elevation", "Records", "Elevation"),
  best("bike_speed", "bike", "Top speed", "maxSpeed", "max", "speed", "Records", "Top speed"),
  best("swim_100", "swim", "100 m", "fastestSplit_100", "min", "time", "Distance", "100 m"),
  best("swim_400", "swim", "400 m", "fastestSplit_400", "min", "time", "Distance", "400 m"),
  best("swim_longest", "swim", "Longest swim", "distance", "max", "meters", "Records", "Longest"),
];

function best(
  key: string,
  sport: BestDefinition["sport"],
  label: string,
  field: string,
  better: BestDefinition["better"],
  unit: BestDefinition["unit"],
  group: BestDefinition["group"],
  short: string,
): BestDefinition {
  return { key, sport, label, field, better, unit, group, short };
}

/** Segment length in meters for "fastest split" bests (used to show pace). */
export function bestDistanceM(def: BestDefinition): number | null {
  const m = /^fastestSplit_(\d+)$/.exec(def.field);
  return m ? Number(m[1]) : null;
}

export type BestAttempt = {
  activityId: number;
  activityName: string | null;
  date: string;
  value: number;
  garminPr: boolean;
};

/** A best with its top attempts (best first). */
export type PersonalBest = BestDefinition & {
  value: number | null;
  activityId: number | null;
  activityName: string | null;
  date: string | null;
  garminPr: boolean;
  attempts: BestAttempt[];
};

export function formatBest(def: BestDefinition, value: number | null, units: Units): string {
  if (value == null) return "—";
  switch (def.unit) {
    case "time":
      return formatDuration(value);
    case "watts":
      return `${Math.round(value)} W`;
    case "meters":
      return formatDistance(value, units, def.sport);
    case "elevation":
      return formatElevation(value, units);
    case "speed":
      return units === "imperial" ? `${((value * 3.6) / 1.609344).toFixed(1)} mph` : `${(value * 3.6).toFixed(1)} km/h`;
  }
}

/** Gap between an attempt and the best, e.g. "+0:12" or "−15 W". */
export function formatGap(def: BestDefinition, value: number, bestValue: number, units: Units): string {
  const gap = Math.abs(value - bestValue);
  if (gap === 0) return "Best";
  const sign = def.better === "min" ? "+" : "−";
  return `${sign}${formatBest(def, gap, units)}`;
}

export const BEST_HELP: Record<string, string> = {
  run_1k: "Fastest 1 km segment inside any of your runs.",
  run_mile: "Fastest mile segment inside any of your runs.",
  run_5k: "Fastest 5 km segment inside any of your runs.",
  run_10k: "Fastest 10 km segment inside any of your runs.",
  run_half: "Fastest 21.1 km segment inside any of your runs.",
  run_marathon: "Fastest 42.2 km segment inside any of your runs.",
  bike_p5s: "Highest average power held for 5 seconds (sprint).",
  bike_p1m: "Highest average power held for 1 minute.",
  bike_p5m: "Highest average power held for 5 minutes (close to VO2 max effort).",
  bike_p20m: "Highest average power held for 20 minutes. About 95% of it estimates your FTP.",
  bike_p60m: "Highest average power held for an hour, the classic definition of FTP.",
  bike_40k: "Fastest 40 km segment inside any of your rides.",
  bike_longest: "Your longest ride by distance.",
  bike_climb: "Most elevation gained in a single ride.",
  bike_speed: "Highest speed reached on a ride.",
  swim_100: "Fastest 100 segment inside any of your swims.",
  swim_400: "Fastest 400 segment inside any of your swims.",
  swim_longest: "Your longest swim by distance.",
};

// ─── Races ───────────────────────────────────────────────────────────────────

export type RaceClass = { key: string; label: string; meters: number };

export const RACE_CLASSES: Record<"run" | "bike" | "swim", RaceClass[]> = {
  run: [
    { key: "5k", label: "5K", meters: 5000 },
    { key: "10k", label: "10K", meters: 10000 },
    { key: "half", label: "Half marathon", meters: 21097.5 },
    { key: "marathon", label: "Marathon", meters: 42195 },
  ],
  bike: [
    { key: "40k", label: "40 km", meters: 40000 },
    { key: "100k", label: "100 km", meters: 100000 },
    { key: "160k", label: "Century", meters: 160934 },
  ],
  swim: [
    { key: "1500", label: "1,500 m", meters: 1500 },
    { key: "3800", label: "3.8 km", meters: 3800 },
  ],
};

/** GPS distances of real races run a bit long, so allow -3% / +5%. */
export function raceClassFor(sport: string, meters: number | null): RaceClass | null {
  if (!meters || !(sport in RACE_CLASSES)) return null;
  return (
    RACE_CLASSES[sport as keyof typeof RACE_CLASSES].find(
      (c) => meters >= c.meters * 0.97 && meters <= c.meters * 1.05,
    ) ?? null
  );
}

const RACE_WORDS =
  /\b(race|carrera|marat[oó]n|marathon|half|medio|media|21\s?k|10\s?k|5\s?k|42\s?k|triat|ironman|gran fondo|granfondo|trail)\b/i;

/** Suggests races: Garmin's race tag, or a standard distance with a race-like name. */
export function looksLikeRace(input: {
  sport: string;
  distanceM: number | null;
  name: string | null;
  eventType: string | null;
}) {
  if (input.eventType === "race") return true;
  return raceClassFor(input.sport, input.distanceM) !== null && RACE_WORDS.test(input.name ?? "");
}

// ─── Period comparison ───────────────────────────────────────────────────────

export type Trend = {
  delta: number | null;
  direction: "up" | "down" | "flat";
  tone: "success" | "warning" | "danger" | "neutral";
};

/**
 * Compares this period's value with the previous period of the same length.
 * `better` says which direction is good; changes smaller than `threshold` count as flat.
 */
export function compare(
  current: number | null | undefined,
  previous: number | null | undefined,
  better: "up" | "down" | "none",
  threshold = 0,
): Trend {
  if (current == null || previous == null) return { delta: null, direction: "flat", tone: "neutral" };
  const delta = current - previous;
  if (Math.abs(delta) <= threshold) return { delta, direction: "flat", tone: "neutral" };
  const direction = delta > 0 ? "up" : "down";
  if (better === "none") return { delta, direction, tone: "neutral" };
  return { delta, direction, tone: direction === better ? "success" : "warning" };
}

/** Load trend in words: the 7-day load now vs at the start of the period. */
export function loadTrend(acuteNow: number, acuteBefore: number): { label: string; direction: Trend["direction"] } {
  if (acuteBefore <= 0)
    return acuteNow > 0 ? { label: "Building up", direction: "up" } : { label: "No load", direction: "flat" };
  const change = (acuteNow - acuteBefore) / acuteBefore;
  if (change > 0.1) return { label: "Rising", direction: "up" };
  if (change < -0.1) return { label: "Easing off", direction: "down" };
  return { label: "Steady", direction: "flat" };
}

// ─── Summary sentence ────────────────────────────────────────────────────────

export type SummaryInput = {
  rangeLabel: string;
  weeklyHours: number;
  topSport: string | null;
  loadBand: string;
  loadTrend: string;
  sleepHours: number | null;
  sleepScore: number | null;
  sleepScoreDelta: number | null;
  restingHr: number | null;
  restingHrTrend: Trend["direction"];
};

const SPORT_NOUN: Record<string, string> = {
  run: "running",
  bike: "cycling",
  swim: "swimming",
  strength: "strength training",
  other: "other sports",
};

const LOAD_PHRASE: Record<string, string> = {
  "Productive range": "in the productive range",
  "Below your usual load": "below your usual load",
  "High, watch recovery": "high, so watch recovery",
  "Spike, injury risk": "spiking, with a higher injury risk",
  "Not enough history": "still building a baseline",
};

function hoursText(h: number) {
  const whole = Math.floor(h);
  const minutes = Math.round((h - whole) * 60);
  return whole ? `${whole}h ${String(minutes).padStart(2, "0")}m` : `${minutes}m`;
}

/**
 * One-paragraph summary built from the numbers. Placeholder until the Coach writes it.
 */
export function buildSummary(s: SummaryInput): string {
  const parts: string[] = [];
  if (s.weeklyHours > 0) {
    parts.push(
      `Over the ${s.rangeLabel} you trained ${hoursText(s.weeklyHours)} a week${s.topSport ? `, mostly ${SPORT_NOUN[s.topSport] ?? s.topSport}` : ""}.`,
    );
  } else {
    parts.push(`No training recorded in the ${s.rangeLabel}.`);
  }
  if (s.weeklyHours > 0) parts.push(`Load is ${s.loadTrend.toLowerCase()} and ${LOAD_PHRASE[s.loadBand] ?? "steady"}.`);
  if (s.sleepHours != null) {
    const score = s.sleepScore != null ? ` with a score of ${Math.round(s.sleepScore)}` : "";
    const delta =
      s.sleepScoreDelta != null && Math.abs(s.sleepScoreDelta) >= 2
        ? ` (${s.sleepScoreDelta > 0 ? "up" : "down"} ${Math.round(Math.abs(s.sleepScoreDelta))} from before)`
        : "";
    parts.push(`You slept ${hoursText(s.sleepHours)} a night${score}${delta}.`);
  }
  if (s.restingHr != null) {
    const trend = s.restingHrTrend === "flat" ? "steady" : s.restingHrTrend === "up" ? "slightly up" : "slightly down";
    parts.push(`Resting heart rate is ${trend} at ${Math.round(s.restingHr)} bpm.`);
  }
  return parts.join(" ");
}

/** Short range names for chips and menus. */
export const RANGE_SHORT: Record<DashboardRange, string> = {
  "7d": "7 days",
  "4w": "4 weeks",
  "12w": "12 weeks",
  "6m": "6 months",
  "1y": "1 year",
};

export const RANGE_PHRASE: Record<DashboardRange, string> = {
  "7d": "last 7 days",
  "4w": "last 4 weeks",
  "12w": "last 12 weeks",
  "6m": "last 6 months",
  "1y": "last year",
};

// ─── Trend wording (KPI cards) ───────────────────────────────────────────────

export const PREVIOUS_PHRASE: Record<DashboardRange, string> = {
  "7d": "the previous 7 days",
  "4w": "the previous 4 weeks",
  "12w": "the previous 12 weeks",
  "6m": "the previous 6 months",
  "1y": "the previous year",
};

/** "Up 14 vs the previous 4 weeks" / "About the same as the previous 4 weeks". */
export function trendSentence(trend: Trend, formattedDelta: string, range: DashboardRange): string {
  if (trend.delta == null) return "Nothing to compare with yet";
  if (trend.direction === "flat") return `About the same as ${PREVIOUS_PHRASE[range]}`;
  return `${trend.direction === "up" ? "Up" : "Down"} ${formattedDelta} vs ${PREVIOUS_PHRASE[range]}`;
}

export type MetricKey = "sleep" | "stress" | "bodyBattery" | "restingHr" | "steps" | "vo2" | "trainingTime";

/** What a change means for each metric, in plain words. */
const MEANING: Record<MetricKey, { up: string; down: string; flat: string }> = {
  sleep: { up: "Sleeping better", down: "Sleeping worse", flat: "Sleep is stable" },
  stress: { up: "More stressed than before", down: "Calmer than before", flat: "Stress is stable" },
  bodyBattery: { up: "More energy in reserve", down: "Less energy in reserve", flat: "Energy is stable" },
  restingHr: { up: "Can signal fatigue, keep an eye on it", down: "Recovering well", flat: "Stable, a good sign" },
  steps: { up: "More active day to day", down: "Less active day to day", flat: "Daily activity is stable" },
  vo2: { up: "Aerobic fitness improving", down: "Aerobic fitness dipping", flat: "Aerobic fitness stable" },
  trainingTime: { up: "Training more", down: "Training less", flat: "Training volume is stable" },
};

export function trendMeaning(metric: MetricKey, trend: Trend): string | null {
  if (trend.delta == null) return null;
  return MEANING[metric][trend.direction];
}

// ─── Charts helpers ──────────────────────────────────────────────────────────

/** Monday (ISO week start) of a YYYY-MM-DD date. */
export function weekStart(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/**
 * Averages daily rows into weekly rows (keyed by the week's Monday, in `day`), so long ranges
 * don't draw hundreds of thin bars. Nulls are ignored; a week with no values stays null.
 */
export function weeklyAverages<R extends { day: string }, K extends keyof R & string>(
  rows: R[],
  keys: K[],
): Array<{ day: string } & Record<K, number | null>> {
  const weeks = new Map<string, Record<string, { sum: number; n: number }>>();
  for (const row of rows) {
    const w = weekStart(row.day);
    const acc = weeks.get(w) ?? {};
    for (const k of keys) {
      const v = row[k];
      if (typeof v !== "number") continue;
      const cell = acc[k] ?? { sum: 0, n: 0 };
      acc[k] = { sum: cell.sum + v, n: cell.n + 1 };
    }
    weeks.set(w, acc);
  }
  return [...weeks.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, acc]) => {
      const out: Record<string, number | string | null> = { day };
      for (const k of keys) {
        const cell = acc[k];
        out[k] = cell ? cell.sum / cell.n : null;
      }
      return out as { day: string } & Record<K, number | null>;
    });
}

// ─── Coach cost ──────────────────────────────────────────────────────────────

/** USD per million tokens (prompts up to 100K tokens). */
const PRICES: Record<string, { input: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
};

export function llmCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const p = PRICES[model] ?? PRICES["claude-haiku-5-5"];
  if (!p) return 0;
  return (inputTokens * p.input + outputTokens * p.output) / 1_000_000;
}

// ─── Training status (the coach's verdict, computed here, explained by the model) ──

export type TrainingStatusKey =
  | "productive"
  | "maintaining"
  | "pushing"
  | "overreaching"
  | "strained"
  | "recovering"
  | "detraining"
  | "baseline";

export type TrainingStatus = {
  key: TrainingStatusKey;
  label: string;
  tone: "success" | "info" | "warning" | "danger" | "neutral";
  /** Evidence behind the verdict, in plain words */
  reasons: string[];
};

export type FitnessTrend = "building" | "steady" | "declining" | "unknown";

/** Fitness direction from the 28-day load now vs at the start of the period (±8% counts as steady). */
export function fitnessTrend(chronicNow: number, chronicBefore: number): FitnessTrend {
  if (chronicBefore <= 0) return chronicNow > 0 ? "building" : "unknown";
  const change = (chronicNow - chronicBefore) / chronicBefore;
  if (change > 0.08) return "building";
  if (change < -0.08) return "declining";
  return "steady";
}

/**
 * Recovery signals that matter for training. `warnings` are changes vs the previous period
 * (they can change the verdict); `notes` are standing habits worth mentioning (they don't).
 */
export function recoverySignals(s: {
  hrvNights: number;
  hrvNightsBelow: number;
  restingHrDelta: number | null;
  sleepScoreDelta: number | null;
  stressDelta: number | null;
  bodyBatteryDelta: number | null;
  sleepHours: number | null;
}): { warnings: string[]; notes: string[] } {
  const warnings: string[] = [];
  const notes: string[] = [];
  if (s.hrvNights >= 3 && s.hrvNightsBelow / s.hrvNights >= 0.3) {
    warnings.push(`HRV below baseline on ${s.hrvNightsBelow} of ${s.hrvNights} nights`);
  }
  if (s.restingHrDelta != null && s.restingHrDelta >= 2)
    warnings.push(`Resting HR up ${s.restingHrDelta.toFixed(1)} bpm`);
  if (s.sleepScoreDelta != null && s.sleepScoreDelta <= -3)
    warnings.push(`Sleep score down ${Math.round(-s.sleepScoreDelta)}`);
  if (s.stressDelta != null && s.stressDelta >= 5) warnings.push(`Stress up ${Math.round(s.stressDelta)}`);
  if (s.bodyBatteryDelta != null && s.bodyBatteryDelta <= -5) {
    warnings.push(`Body Battery high down ${Math.round(-s.bodyBatteryDelta)}`);
  }
  if (s.sleepHours != null && s.sleepHours < 6.5)
    notes.push(`Sleeping ${s.sleepHours.toFixed(1)} h a night on average`);
  return { warnings, notes };
}

/**
 * Where training is heading, Garmin-style: load ratio (last 7 days vs usual week), fitness trend
 * (28-day load) and recovery warnings. Order matters: risk first, then direction.
 */
export function trainingStatus(i: { ratio: number | null; fitness: FitnessTrend; warnings: string[] }): TrainingStatus {
  const ratioText = i.ratio == null ? null : `Load ratio ${i.ratio.toFixed(2)}`;
  const fitnessText = i.fitness === "unknown" ? null : `Fitness load ${i.fitness}`;
  const base = [ratioText, fitnessText].filter((x): x is string => x != null);
  const flags = i.warnings.length;
  const make = (
    key: TrainingStatusKey,
    label: string,
    tone: TrainingStatus["tone"],
    reasons = base,
  ): TrainingStatus => ({
    key,
    label,
    tone,
    reasons,
  });

  if (i.ratio == null || i.fitness === "unknown")
    return make("baseline", "Building a baseline", "neutral", ["Not enough history yet"]);
  if (i.ratio > 1.5 || (i.ratio > 1.3 && flags >= 2)) {
    return make("overreaching", "Overreaching", "danger", [...base, ...i.warnings]);
  }
  if (flags >= 2) return make("strained", "Recovery is lagging", "warning", [...base, ...i.warnings]);
  if (i.ratio > 1.3) return make("pushing", "Pushing hard", "warning", [...base, ...i.warnings]);
  if (i.ratio < 0.8 && i.fitness === "declining") return make("detraining", "Detraining", "warning");
  if (i.ratio < 0.8) return make("recovering", "Lighter period", "neutral");
  if (i.fitness === "building") return make("productive", "Productive", "success", [...base, ...i.warnings]);
  return make("maintaining", "Maintaining", "info", [...base, ...i.warnings]);
}
