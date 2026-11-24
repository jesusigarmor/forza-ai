/**
 * What an activity's detail view shows, per sport. Each metric appears only when the activity has it,
 * so strength never shows elevation and a treadmill run never shows an empty elevation row.
 * Field coverage was measured on real Garmin data (see the design doc's Tables section).
 */
import { formatDistance, formatDuration, formatElevation, formatPace, type SportKey, type Units } from "./format";

export type ActivityInput = {
  sport: SportKey;
  typeKey: string | null;
  distanceM: number | null;
  durationS: number | null;
  movingS: number | null;
  avgHr: number | null;
  maxHr: number | null;
  calories: number | null;
  elevationGainM: number | null;
  trainingLoad: number | null;
  aerobicTe: number | null;
  anaerobicTe: number | null;
  hrZoneSeconds: number[] | null;
  raw: unknown;
};

export type MetricRow = { label: string; value: string };
export type MetricSection = { title: string; rows: MetricRow[] };
export type Exercise = { name: string; sets: number; reps: number | null; weight: string | null };

export type ActivityView = {
  headline: { value: string; detail: string | null };
  sections: MetricSection[];
  zones: number[] | null;
  exercises: Exercise[];
};

/** A positive number, or null (Garmin uses 0 for "not measured" on many fields). */
function pos(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function rows(...items: Array<MetricRow | null | false>): MetricRow[] {
  return items.filter((r): r is MetricRow => Boolean(r));
}

const row = (label: string, value: number | null, format: (v: number) => string): MetricRow | null =>
  value === null ? null : { label, value: format(value) };

const round = (v: number) => String(Math.round(v));

/** "LACTATE_THRESHOLD" → "Lactate threshold" */
export function humanize(key: string): string {
  const text = key.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function paceFromSpeed(sport: SportKey, speedMs: number, units: Units) {
  return formatPace(sport, speedMs * 1000, 1000, units);
}

function speed(ms: number, units: Units) {
  const perHour = ms * 3.6;
  return units === "imperial" ? `${(perHour / 1.609344).toFixed(1)} mph` : `${perHour.toFixed(1)} km/h`;
}

function effort(a: ActivityInput, r: Record<string, unknown>): MetricSection {
  const label =
    typeof r.trainingEffectLabel === "string" && r.trainingEffectLabel !== "UNKNOWN" ? r.trainingEffectLabel : null;
  const bodyBattery =
    typeof r.differenceBodyBattery === "number" && r.differenceBodyBattery !== 0 ? r.differenceBodyBattery : null;
  const moderate = pos(r.moderateIntensityMinutes);
  const vigorous = pos(r.vigorousIntensityMinutes);
  return {
    title: "Effort",
    rows: rows(
      a.avgHr !== null && {
        label: "Heart rate",
        value: `${Math.round(a.avgHr)} avg${a.maxHr ? ` · ${Math.round(a.maxHr)} max` : ""} bpm`,
      },
      pos(a.aerobicTe) !== null && {
        label: "Training effect",
        value: `${a.aerobicTe?.toFixed(1)} aerobic · ${(a.anaerobicTe ?? 0).toFixed(1)} anaerobic`,
      },
      label !== null && { label: "Primary benefit", value: humanize(label) },
      row("Training load", pos(a.trainingLoad), round),
      row("Calories", pos(a.calories), round),
      bodyBattery !== null && { label: "Body Battery", value: `${bodyBattery > 0 ? "+" : ""}${bodyBattery}` },
      (moderate !== null || vigorous !== null) && {
        label: "Intensity minutes",
        value: [moderate && `${moderate} moderate`, vigorous && `${vigorous} vigorous`].filter(Boolean).join(" · "),
      },
    ),
  };
}

const BEST_EFFORTS: Array<[string, string]> = [
  ["fastestSplit_1000", "1 km"],
  ["fastestSplit_1609", "1 mile"],
  ["fastestSplit_5000", "5 km"],
  ["fastestSplit_10000", "10 km"],
  ["fastestSplit_21098", "Half marathon"],
  ["fastestSplit_42195", "Marathon"],
];

function running(a: ActivityInput, r: Record<string, unknown>, units: Units): MetricSection[] {
  const gap = pos(r.avgGradeAdjustedSpeed);
  const stride = pos(r.avgStrideLength);
  const power = pos(r.avgPower);
  return [
    {
      title: "Running",
      rows: rows(
        gap !== null && { label: "Grade-adjusted pace", value: paceFromSpeed("run", gap, units) },
        row("Cadence", pos(r.averageRunningCadenceInStepsPerMinute), (v) => `${Math.round(v)} spm`),
        row("Stride length", stride, (v) => `${(v / 100).toFixed(2)} m`),
        row("Steps", pos(r.steps), (v) => Math.round(v).toLocaleString("en-US")),
        row("Elevation gain", pos(a.elevationGainM), (v) => formatElevation(v, units)),
        power !== null && {
          label: "Power",
          value: `${Math.round(power)} avg${pos(r.normPower) ? ` · ${Math.round(Number(r.normPower))} normalized` : ""} W`,
        },
        row("Ground contact", pos(r.avgGroundContactTime), (v) => `${Math.round(v)} ms`),
        row("Vertical oscillation", pos(r.avgVerticalOscillation), (v) => `${v.toFixed(1)} cm`),
        row("Vertical ratio", pos(r.avgVerticalRatio), (v) => `${v.toFixed(1)} %`),
      ),
    },
    {
      title: "Best efforts",
      rows: rows(...BEST_EFFORTS.map(([key, label]) => row(label, pos(r[key]), formatDuration))),
    },
  ];
}

function cycling(a: ActivityInput, r: Record<string, unknown>, units: Units): MetricSection[] {
  const power = pos(r.avgPower);
  return [
    {
      title: "Cycling",
      rows: rows(
        row("Max speed", pos(r.maxSpeed), (v) => speed(v, units)),
        row("Elevation gain", pos(a.elevationGainM), (v) => formatElevation(v, units)),
        row("Cadence", pos(r.averageBikingCadenceInRevPerMinute), (v) => `${Math.round(v)} rpm`),
        power !== null && {
          label: "Power",
          value: `${Math.round(power)} avg${pos(r.normPower) ? ` · ${Math.round(Number(r.normPower))} normalized` : ""} W`,
        },
        row("Max power", pos(r.maxPower), (v) => `${Math.round(v)} W`),
        row("Best 20 min power", pos(r.max20MinPower), (v) => `${Math.round(v)} W`),
        row("Training stress score", pos(r.trainingStressScore), round),
        row("Intensity factor", pos(r.intensityFactor), (v) => v.toFixed(2)),
      ),
    },
  ];
}

function swimming(r: Record<string, unknown>, units: Units): MetricSection[] {
  const poolCm = pos(r.poolLength);
  return [
    {
      title: "Swimming",
      rows: rows(
        row("Pool", poolCm, (v) => (units === "imperial" ? `${Math.round((v / 100) * 1.09361)} yd` : `${v / 100} m`)),
        row("Lengths", pos(r.activeLengths), round),
        row("Best 100", pos(r.fastestSplit_100), formatDuration),
        row("SWOLF", pos(r.averageSwolf), round),
        row("Strokes", pos(r.strokes), round),
        row("Strokes per length", pos(r.avgStrokes), (v) => v.toFixed(1)),
        row("Stroke rate", pos(r.averageSwimCadenceInStrokesPerMinute), (v) => `${Math.round(v)} spm`),
        row("Distance per stroke", pos(r.avgStrokeDistance), (v) => `${v.toFixed(2)} m`),
      ),
    },
  ];
}

function exercisesOf(r: Record<string, unknown>): Exercise[] {
  const list = Array.isArray(r.summarizedExerciseSets) ? r.summarizedExerciseSets : [];
  return list
    .map((item) => {
      const s = (item ?? {}) as Record<string, unknown>;
      const sets = pos(s.sets);
      if (!sets) return null;
      const category = typeof s.category === "string" && s.category !== "UNKNOWN" ? humanize(s.category) : "Other";
      // Garmin reports set weights in grams.
      const weight = pos(s.maxWeight);
      return { name: category, sets, reps: pos(s.reps), weight: weight ? `${Math.round(weight / 100) / 10} kg` : null };
    })
    .filter((e): e is Exercise => e !== null)
    .sort((x, y) => y.sets - x.sets);
}

export function buildActivityView(a: ActivityInput, units: Units): ActivityView {
  const r = (a.raw && typeof a.raw === "object" ? a.raw : {}) as Record<string, unknown>;
  const moving = a.movingS ?? a.durationS;
  const hasDistance = pos(a.distanceM) !== null;

  let headline: ActivityView["headline"];
  if (a.sport === "strength" || !hasDistance) {
    const sets = pos(r.activeSets) ?? pos(r.totalSets);
    const reps = pos(r.totalReps);
    headline = {
      value: formatDuration(a.durationS),
      detail: sets ? `${sets} sets${reps ? ` · ${reps} reps` : ""}` : null,
    };
  } else {
    headline = {
      value: formatDistance(a.distanceM, units, a.sport),
      detail: `${formatDuration(a.durationS)} · ${formatPace(a.sport, a.distanceM, moving, units)}`,
    };
  }

  const sport: MetricSection[] =
    a.sport === "run"
      ? running(a, r, units)
      : a.sport === "bike"
        ? cycling(a, r, units)
        : a.sport === "swim"
          ? swimming(r, units)
          : a.sport === "strength"
            ? [
                {
                  title: "Workout",
                  rows: rows(
                    row("Sets", pos(r.activeSets) ?? pos(r.totalSets), round),
                    row("Reps", pos(r.totalReps), round),
                  ),
                },
              ]
            : [
                {
                  title: "Activity",
                  rows: rows(
                    row("Cadence", pos(r.averageRunningCadenceInStepsPerMinute), (v) => `${Math.round(v)} spm`),
                    row("Steps", pos(r.steps), (v) => Math.round(v).toLocaleString("en-US")),
                    row("Elevation gain", pos(a.elevationGainM), (v) => formatElevation(v, units)),
                  ),
                },
              ];

  const zones = a.hrZoneSeconds?.some((z) => z > 0) ? a.hrZoneSeconds : null;

  return {
    headline,
    sections: [effort(a, r), ...sport].filter((s) => s.rows.length > 0),
    zones,
    exercises: a.sport === "strength" ? exercisesOf(r) : [],
  };
}
