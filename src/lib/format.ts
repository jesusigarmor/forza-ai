/** Display formatting shared by server and client components. All inputs are SI (m, s, m/s). */

export type Units = "metric" | "imperial";
export type SportKey = "run" | "bike" | "swim" | "strength" | "other";

const KM = 1000;
const MILE = 1609.344;

export function formatDistance(meters: number | null | undefined, units: Units, sport?: SportKey): string {
  if (meters == null || meters <= 0) return "—";
  if (sport === "swim")
    return units === "imperial"
      ? `${Math.round(meters * 1.09361)} yd`
      : `${Math.round(meters).toLocaleString("en-US")} m`;
  const value = units === "imperial" ? meters / MILE : meters / KM;
  return `${value.toFixed(value >= 100 ? 0 : 2)} ${units === "imperial" ? "mi" : "km"}`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || seconds <= 0) return "—";
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(rest)}` : `${m}:${pad(rest)}`;
}

/** Compact total duration, e.g. "4h 19m". */
export function formatHours(seconds: number | null | undefined): string {
  if (!seconds) return "0m";
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

/** Pace or speed, the way each sport is usually read: run /km, swim /100m, bike km/h. */
export function formatPace(
  sport: SportKey,
  meters: number | null | undefined,
  seconds: number | null | undefined,
  units: Units,
): string {
  if (!meters || !seconds || meters <= 0 || seconds <= 0) return "—";
  if (sport === "bike") {
    const perHour = (meters / seconds) * 3600;
    return units === "imperial" ? `${(perHour / MILE).toFixed(1)} mph` : `${(perHour / KM).toFixed(1)} km/h`;
  }
  if (sport === "swim") {
    const per100 = seconds / (meters / 100);
    return `${formatDuration(per100)} /100${units === "imperial" ? "yd" : "m"}`;
  }
  const perUnit = seconds / (meters / (units === "imperial" ? MILE : KM));
  return `${formatDuration(perUnit)} /${units === "imperial" ? "mi" : "km"}`;
}

export function formatElevation(meters: number | null | undefined, units: Units): string {
  if (meters == null) return "—";
  return units === "imperial" ? `${Math.round(meters * 3.28084)} ft` : `${Math.round(meters)} m`;
}

export function formatNumber(value: number | null | undefined, digits = 0): string {
  return value == null ? "—" : value.toFixed(digits);
}

const dayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const fullDayFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** "2026-11-22" → "Sun 22 Nov" (dates are calendar days, formatted in UTC to avoid shifting). */
export function formatDay(day: string): string {
  return dayFormat.format(new Date(`${day}T00:00:00Z`)).replace(",", "");
}

export function formatFullDay(day: string): string {
  return fullDayFormat.format(new Date(`${day}T00:00:00Z`)).replace(",", "");
}

export const sportLabel: Record<SportKey, string> = {
  run: "Run",
  bike: "Bike",
  swim: "Swim",
  strength: "Strength",
  other: "Other",
};
