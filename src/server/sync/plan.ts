/**
 * Pure sync planning: which chunks (data type × date range) a sync must fetch.
 * Garmin caps date ranges per endpoint (28–31 days for sleep, steps, stress…), so every range
 * is split into 28-day windows. Windows go from newest to oldest, so recent data shows up first.
 */
import type { SyncChunk, SyncDataType } from "../db/schema";

export const WINDOW_DAYS = 28;
/** Re-fetch the last days on every delta: sleep and HRV for "today" settle the next morning. */
export const DELTA_OVERLAP_DAYS = 2;

/** Data types fetched per date window (hr_zones has no date range). */
export const RANGED_TYPES: SyncDataType[] = ["activities", "daily_summaries", "sleep", "hrv", "vo2max"];

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + n)).toISOString().slice(0, 10);
}

export function todayUtc(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** [from, to] inclusive windows of at most WINDOW_DAYS, newest first. */
export function windows(from: string, to: string): Array<{ from: string; to: string }> {
  const result: Array<{ from: string; to: string }> = [];
  let end = to;
  while (end >= from) {
    const start = addDays(end, -(WINDOW_DAYS - 1));
    result.push({ from: start < from ? from : start, to: end });
    end = addDays(start, -1);
  }
  return result;
}

/** Backfill: HR zones once, then every data type for each window from `to` back to `from`. */
export function planBackfill(from: string, to: string): SyncChunk[] {
  const chunks: SyncChunk[] = [{ type: "hr_zones", from: to, to }];
  for (const w of windows(from, to)) {
    for (const type of RANGED_TYPES) chunks.push({ type, ...w });
  }
  return chunks;
}

/**
 * Delta: each data type from where it last synced (minus an overlap) up to today.
 * Types never synced get the last window only; the backfill covers older history.
 */
export function planDelta(newestByType: Partial<Record<SyncDataType, string | null>>, today: string): SyncChunk[] {
  const chunks: SyncChunk[] = [{ type: "hr_zones", from: today, to: today }];
  for (const type of RANGED_TYPES) {
    const newest = newestByType[type];
    const from = newest ? addDays(newest, -DELTA_OVERLAP_DAYS) : addDays(today, -(WINDOW_DAYS - 1));
    for (const w of windows(from, today)) chunks.push({ type, ...w });
  }
  return chunks;
}

const labels: Record<SyncDataType, string> = {
  activities: "Activities",
  daily_summaries: "Daily summaries",
  sleep: "Sleep",
  hrv: "HRV",
  vo2max: "VO2 max",
  hr_zones: "Heart rate zones",
};

export function chunkLabel(chunk: SyncChunk): string {
  if (chunk.type === "hr_zones") return labels.hr_zones;
  const month = new Date(`${chunk.to}T00:00:00Z`).toLocaleDateString("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${labels[chunk.type]} · ${month}`;
}
