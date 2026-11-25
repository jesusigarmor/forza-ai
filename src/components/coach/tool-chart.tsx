"use client";

import { SPORT_SHADES } from "@/lib/dashboard";
import { formatHours, type SportKey, sportLabel } from "@/lib/format";
import { DailyBars, TrendChart } from "../charts/charts";
import { SegmentedBar } from "../charts/segmented-bar";
import { SPORT_ICON } from "../ui/sport-icon";

type Json = Record<string, unknown>;
type Row = Record<string, number | string | null>;

const asRows = (v: unknown): Row[] => (Array.isArray(v) ? (v as Row[]) : []);
/** A field of a tool row, never undefined (charts take null for gaps). */
const val = (r: Row, k: string) => r[k] ?? null;

/** Tool output reaches the UI as a JSON string (or already parsed); errors and empty results draw nothing. */
function parse(output: unknown): Json | unknown[] | null {
  if (typeof output === "string") {
    try {
      return JSON.parse(output) as Json;
    } catch {
      return null;
    }
  }
  return (output as Json) ?? null;
}

/**
 * A small chart of the data the coach just read, in the dashboard's style, so the answer and its
 * numbers sit side by side. Only for tools whose results chart well.
 */
export function ToolChart({ tool, output }: { tool: string; output: unknown }) {
  const data = parse(output);
  if (!data || (data as Json).error) return null;
  const d = data as Json;

  let title = "";
  let chart: React.ReactNode = null;

  switch (tool) {
    case "get_sleep": {
      const nights = asRows(d.nights).map((n) => ({ day: val(n, "night"), hours: val(n, "asleep_h") }));
      if (nights.length < 2) return null;
      title = "Hours asleep";
      chart = <DailyBars data={nights} dataKey="hours" name="Asleep" unit=" h" digits={1} height={150} />;
      break;
    }
    case "get_hrv": {
      const nights = asRows(d.nights).map((n) => {
        const [low, high] = String(n.baseline_ms ?? "")
          .split("-")
          .map(Number);
        return { day: val(n, "day"), value: val(n, "hrv_ms"), low: low || null, high: high || null };
      });
      if (nights.length < 2) return null;
      title = "HRV and baseline";
      chart = (
        <TrendChart
          data={nights}
          height={150}
          series={[{ key: "value", name: "HRV", unit: " ms" }]}
          band={{ low: "low", high: "high", name: "Baseline" }}
        />
      );
      break;
    }
    case "get_daily_summary": {
      const days = asRows(d.days).map((x) => ({
        day: val(x, "day"),
        rhr: val(x, "resting_hr_bpm"),
        bb: val(x, "body_battery_high"),
      }));
      if (days.length < 2) return null;
      title = "Resting HR and Body Battery high";
      chart = (
        <TrendChart
          data={days}
          height={150}
          series={[
            { key: "rhr", name: "Resting HR", unit: " bpm" },
            { key: "bb", name: "Body Battery high", color: "#8a8a8a", dashed: true },
          ]}
        />
      );
      break;
    }
    case "get_vo2max": {
      const est = asRows(d.estimates);
      if (est.length < 2) return null;
      title = "VO2 max";
      chart = (
        <TrendChart
          data={est}
          height={150}
          series={[
            { key: "running", name: "Running", digits: 1 },
            { key: "cycling", name: "Cycling", color: "#8a8a8a", dashed: true, digits: 1 },
          ]}
        />
      );
      break;
    }
    case "get_heart_rate_day": {
      const hours = asRows(d.hourly);
      if (hours.length < 2) return null;
      title = `Heart rate by hour · ${String(d.date ?? "")}`;
      chart = <DailyBars data={hours} dataKey="avg" name="Avg HR" unit=" bpm" x="hour" height={150} />;
      break;
    }
    case "get_body_battery_day": {
      const hours = asRows(d.hourly_level);
      if (hours.length < 2) return null;
      title = `Body Battery by hour · ${String(d.date ?? "")}`;
      chart = (
        <TrendChart data={hours} height={150} x="hour" domain={[0, 100]} series={[{ key: "level", name: "Level" }]} />
      );
      break;
    }
    case "get_training_status": {
      const sports = asRows(d.volume_per_sport)
        .map((s) => {
          const sport = s.sport as SportKey;
          const perWeek = (s.hours_per_week as unknown as { now: number | null } | null)?.now ?? 0;
          return {
            key: sport,
            label: sportLabel[sport] ?? String(sport),
            value: perWeek,
            color: SPORT_SHADES[sport] ?? "#525252",
            icon: SPORT_ICON[sport],
            detail: `${formatHours(perWeek * 3600)} / week`,
          };
        })
        .filter((s) => s.value > 0);
      if (!sports.length) return null;
      title = "Training time by sport";
      chart = <SegmentedBar segments={sports} label="Training time by sport" />;
      break;
    }
    default:
      return null;
  }

  return (
    <figure className="flex flex-col gap-2 rounded-inner border border-border bg-card px-4 py-3">
      <figcaption className="text-xs text-muted">{title}</figcaption>
      {chart}
    </figure>
  );
}
