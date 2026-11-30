import { formatDuration, formatHours, formatNumber } from "@/lib/format";
import type { DailyRow, DailyTableKey } from "@/lib/tables/daily";
import { Tag, type TagTone } from "../ui/primitives";

/** A column of a day-based table. `id` is the field the server returns and sorts by. */
export type DailyColumn = {
  id: string;
  label: string;
  numeric?: boolean;
  /** Hidden until enabled in Display */
  hiddenByDefault?: boolean;
  cell: (row: DailyRow) => React.ReactNode;
};

const n = (v: unknown) => (typeof v === "number" ? v : null);
const int = (v: unknown) => formatNumber(n(v));
const range = (low: unknown, high: unknown, unit = "") =>
  n(low) == null && n(high) == null ? "—" : `${formatNumber(n(low))}–${formatNumber(n(high))}${unit}`;

/** Garmin's HRV status: blue when balanced, yellow unbalanced, red low or poor, grey while it builds a baseline. */
const HRV_STATUS: Record<string, { tone: TagTone; label: string }> = {
  BALANCED: { tone: "info", label: "Balanced" },
  UNBALANCED: { tone: "warning", label: "Unbalanced" },
  LOW: { tone: "danger", label: "Low" },
  POOR: { tone: "danger", label: "Poor" },
  NONE: { tone: "neutral", label: "No status" },
};

function SleepStages({ row }: { row: DailyRow }) {
  const parts = [
    { name: "Deep", v: n(row.deepS), c: "#fafafa" },
    { name: "Light", v: n(row.lightS), c: "#a3a3a3" },
    { name: "REM", v: n(row.remS), c: "#6b6b6b" },
    { name: "Awake", v: n(row.awakeS), c: "#333" },
  ].filter((p) => p.v);
  if (!parts.length) return <span className="text-muted">—</span>;
  const summary = parts.map((p) => `${p.name} ${formatHours(p.v)}`).join(" · ");
  return (
    <span className="inline-flex h-3 w-28 items-center gap-0.5" role="img" aria-label={summary} title={summary}>
      {parts.map((p) => (
        <span
          key={p.name}
          title={`${p.name}: ${formatHours(p.v)}`}
          className="h-1.5 rounded-full"
          style={{ flex: p.v ?? 0, background: p.c }}
        />
      ))}
    </span>
  );
}

export const DAILY_COLUMNS: Record<DailyTableKey, DailyColumn[]> = {
  daily: [
    {
      id: "steps",
      label: "Steps",
      numeric: true,
      cell: (r) => (n(r.steps) ? Number(r.steps).toLocaleString("en-US") : "—"),
    },
    { id: "restingHr", label: "Resting HR", numeric: true, cell: (r) => int(r.restingHr) },
    { id: "maxHr", label: "HR range", numeric: true, cell: (r) => range(r.minHr, r.maxHr) },
    { id: "avgStress", label: "Avg stress", numeric: true, cell: (r) => int(r.avgStress) },
    {
      id: "bodyBatteryHigh",
      label: "Body Battery",
      numeric: true,
      cell: (r) => range(r.bodyBatteryLow, r.bodyBatteryHigh),
    },
    {
      id: "bodyBatteryCharged",
      label: "Charged / drained",
      numeric: true,
      hiddenByDefault: true,
      cell: (r) =>
        n(r.bodyBatteryCharged) == null ? "—" : `+${int(r.bodyBatteryCharged)} / −${int(r.bodyBatteryDrained)}`,
    },
    {
      id: "intensityVigorous",
      label: "Intensity minutes",
      numeric: true,
      cell: (r) =>
        n(r.intensityModerate) == null && n(r.intensityVigorous) == null
          ? "—"
          : `${int(r.intensityModerate)} / ${int(r.intensityVigorous)}`,
    },
    { id: "caloriesTotal", label: "Calories", numeric: true, cell: (r) => int(r.caloriesTotal) },
    {
      id: "respirationAvg",
      label: "Respiration",
      numeric: true,
      hiddenByDefault: true,
      cell: (r) => int(r.respirationAvg),
    },
    {
      id: "spo2Avg",
      label: "SpO2",
      numeric: true,
      hiddenByDefault: true,
      cell: (r) => (n(r.spo2Avg) ? `${int(r.spo2Avg)}%` : "—"),
    },
  ],
  sleep: [
    { id: "sleepS", label: "Sleep", numeric: true, cell: (r) => (n(r.sleepS) ? formatHours(n(r.sleepS)) : "—") },
    { id: "score", label: "Sleep score", numeric: true, cell: (r) => int(r.score) },
    { id: "stages", label: "Stages", cell: (r) => <SleepStages row={r} /> },
    { id: "deepS", label: "Deep", numeric: true, cell: (r) => formatDuration(n(r.deepS)) },
    { id: "lightS", label: "Light", numeric: true, hiddenByDefault: true, cell: (r) => formatDuration(n(r.lightS)) },
    { id: "remS", label: "REM", numeric: true, cell: (r) => formatDuration(n(r.remS)) },
    { id: "awakeS", label: "Awake", numeric: true, cell: (r) => formatDuration(n(r.awakeS)) },
    { id: "avgHr", label: "Sleeping HR", numeric: true, cell: (r) => int(r.avgHr) },
    {
      id: "avgSpo2",
      label: "SpO2",
      numeric: true,
      hiddenByDefault: true,
      cell: (r) => (n(r.avgSpo2) ? `${int(r.avgSpo2)}%` : "—"),
    },
    {
      id: "avgRespiration",
      label: "Respiration",
      numeric: true,
      hiddenByDefault: true,
      cell: (r) => int(r.avgRespiration),
    },
    { id: "avgStress", label: "Sleep stress", numeric: true, hiddenByDefault: true, cell: (r) => int(r.avgStress) },
  ],
  hrv: [
    {
      id: "lastNightAvg",
      label: "HRV",
      numeric: true,
      cell: (r) => (n(r.lastNightAvg) ? `${int(r.lastNightAvg)} ms` : "—"),
    },
    {
      id: "status",
      label: "HRV status",
      cell: (r) => {
        const status = typeof r.status === "string" ? HRV_STATUS[r.status] : undefined;
        return status ? <Tag tone={status.tone}>{status.label}</Tag> : <span className="text-muted">—</span>;
      },
    },
    { id: "baselineLow", label: "Baseline", numeric: true, cell: (r) => range(r.baselineLow, r.baselineHigh, " ms") },
    {
      id: "weeklyAvg",
      label: "7-day avg",
      numeric: true,
      cell: (r) => (n(r.weeklyAvg) ? `${int(r.weeklyAvg)} ms` : "—"),
    },
    {
      id: "lastNight5MinHigh",
      label: "5-min high",
      numeric: true,
      hiddenByDefault: true,
      cell: (r) => (n(r.lastNight5MinHigh) ? `${int(r.lastNight5MinHigh)} ms` : "—"),
    },
    { id: "vo2Generic", label: "VO2 max", numeric: true, cell: (r) => formatNumber(n(r.vo2Generic), 1) },
    { id: "vo2Cycling", label: "VO2 max (cycling)", numeric: true, cell: (r) => formatNumber(n(r.vo2Cycling), 1) },
  ],
};

/** Which group-header averages each table shows, and how. */
export const GROUP_AVERAGES: Record<DailyTableKey, Array<{ field: string; format: (v: number) => string }>> = {
  daily: [
    { field: "steps", format: (v) => `${Math.round(v).toLocaleString("en-US")} steps/day` },
    { field: "restingHr", format: (v) => `resting HR ${Math.round(v)}` },
    { field: "avgStress", format: (v) => `stress ${Math.round(v)}` },
  ],
  sleep: [
    { field: "sleepS", format: (v) => `${formatHours(v)} avg` },
    { field: "score", format: (v) => `score ${Math.round(v)}` },
  ],
  hrv: [{ field: "lastNightAvg", format: (v) => `HRV ${Math.round(v)} ms avg` }],
};

/** Tooltip text per table and column (labels like "Steps" mean something different per table). */
export const DAILY_HELP: Record<DailyTableKey, Record<string, string>> = {
  daily: {
    day: "Calendar day.",
    steps: "Steps counted over the whole day.",
    restingHr: "Your lowest sustained heart rate of the day. A rising trend can signal fatigue, illness or stress.",
    maxHr: "Lowest and highest heart rate recorded during the day.",
    avgStress: "Garmin's 0–100 stress level, from heart rate variability while you're not moving. Under 25 is rest.",
    bodyBatteryHigh: "Lowest and highest Body Battery (0–100 energy reserve) of the day.",
    bodyBatteryCharged: "How much Body Battery you gained (mostly sleep) and spent (activity, stress) that day.",
    intensityVigorous:
      "Moderate / vigorous intensity minutes. Vigorous minutes count double toward the weekly goal of 150.",
    caloriesTotal: "Total calories burned: resting (BMR) plus active.",
    respirationAvg: "Average breaths per minute over the day.",
    spo2Avg: "Average blood oxygen saturation measured by the watch.",
  },
  sleep: {
    day: "The morning the night ended (Garmin's convention).",
    sleepS: "Total time asleep (awake time excluded).",
    score: "Garmin's 0–100 sleep score from duration, stages, stress and restlessness. 80+ is good.",
    stages: "Deep (white), light, REM and awake time, in proportion.",
    deepS: "Deep sleep: when the body recovers physically most.",
    lightS: "Light sleep: most of the night, a transition between stages.",
    remS: "REM sleep: dreaming; important for memory and mental recovery.",
    awakeS: "Time awake during the night.",
    avgHr: "Average heart rate while asleep.",
    avgSpo2: "Average blood oxygen during sleep.",
    avgRespiration: "Average breaths per minute during sleep.",
    avgStress: "Average stress level while asleep. Low values mean restful sleep.",
  },
  hrv: {
    day: "The morning after the night HRV was measured.",
    lastNightAvg:
      "Heart rate variability: average variation between heartbeats overnight. Higher than your usual usually means well recovered.",
    status: "Garmin compares last night's HRV with your personal baseline: balanced, unbalanced or low.",
    baselineLow: "Your normal HRV range, learned from the last weeks.",
    weeklyAvg: "Average of the last 7 nights' HRV.",
    lastNight5MinHigh: "Highest 5-minute HRV average during the night.",
    vo2Generic: "Estimated VO2 max (aerobic fitness), in ml/kg/min. Updated after outdoor runs and walks.",
    vo2Cycling: "Estimated cycling VO2 max, updated after rides with a power meter.",
  },
};
