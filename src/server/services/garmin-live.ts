import { garminGet } from "../connectors/garmin/client";
import { getActivityLiveDetails } from "./activities";
import { getGarminAccessToken } from "./garmin-connection";

/**
 * Live Garmin reads for the coach (not stored): intraday heart rate, Body Battery through the day
 * and lap splits. Results are cached ~10 minutes and live calls are capped per user, because
 * Garmin's rate limits are undocumented.
 */

const TTL_MS = 10 * 60_000;
const MAX_CALLS_PER_WINDOW = 30;
const cache = new Map<string, { at: number; value: unknown }>();
const calls = new Map<string, number[]>();

async function cached<T>(userId: string, key: string, load: () => Promise<T>): Promise<T> {
  const k = `${userId}:${key}`;
  const hit = cache.get(k);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;
  const recent = (calls.get(userId) ?? []).filter((t) => Date.now() - t < TTL_MS);
  if (recent.length >= MAX_CALLS_PER_WINDOW) {
    throw new Error("Too many live Garmin requests right now; try again in a few minutes.");
  }
  calls.set(userId, [...recent, Date.now()]);
  const value = await load();
  cache.set(k, { at: Date.now(), value });
  return value;
}

/** Offset between local and UTC timestamps of a Garmin day, in ms. */
function localOffset(startLocal: unknown, startGmt: unknown): number {
  const l = Date.parse(String(startLocal));
  const g = Date.parse(String(startGmt));
  return Number.isFinite(l) && Number.isFinite(g) ? l - g : 0;
}

/** Groups [timestampMs, value] readings into local hours: average (and max) per hour. */
function hourly(readings: Array<[number, number | null]>, offsetMs: number) {
  const byHour = new Map<number, number[]>();
  for (const [ts, v] of readings) {
    if (typeof v !== "number" || v <= 0) continue;
    const hour = new Date(ts + offsetMs).getUTCHours();
    byHour.set(hour, [...(byHour.get(hour) ?? []), v]);
  }
  return [...byHour.entries()]
    .sort(([a], [b]) => a - b)
    .map(([hour, vs]) => ({
      hour,
      avg: Math.round(vs.reduce((s, x) => s + x, 0) / vs.length),
      max: Math.max(...vs),
    }));
}

export async function heartRateDay(userId: string, date: string) {
  return cached(userId, `hr:${date}`, async () => {
    const token = await getGarminAccessToken(userId);
    const d = await garminGet(token, "/wellness-service/wellness/dailyHeartRate", { query: { date } });
    if (!d) return { date, error: "No heart rate data for this day." };
    const values = ((d.heartRateValues ?? []) as unknown as Array<[number, number | null]>).filter(Array.isArray);
    return {
      date,
      resting_hr_bpm: d.restingHeartRate ?? null,
      resting_hr_7_day_avg_bpm: d.lastSevenDaysAvgRestingHeartRate ?? null,
      min_hr_bpm: d.minHeartRate ?? null,
      max_hr_bpm: d.maxHeartRate ?? null,
      hourly: hourly(values, localOffset(d.startTimestampLocal, d.startTimestampGMT)),
    };
  });
}

export async function bodyBatteryDay(userId: string, date: string) {
  return cached(userId, `bb:${date}`, async () => {
    const token = await getGarminAccessToken(userId);
    const list = await garminGet(token, "/wellness-service/wellness/bodyBattery/reports/daily", {
      // 24 intervals: Garmin returns the lowest and highest level of each hour.
      query: { startDate: date, endDate: date, chunks: 24 },
    });
    const day = Array.isArray(list) ? list[0] : null;
    if (!day) return { date, error: "No Body Battery data for this day." };
    // Each row is laid out by the descriptor list; find the timestamp and level columns.
    const desc = day.bodyBatteryValueDescriptorDTOList ?? [];
    const col = (key: string) =>
      desc.find((x) => x.bodyBatteryValueDescriptorKey === key)?.bodyBatteryValueDescriptorIndex;
    const tsIdx = col("timestamp") ?? 0;
    const levelIdx = col("bodyBatteryLevel") ?? 1;
    const rows = ((day.bodyBatteryValuesArray ?? []) as unknown as unknown[][]).map(
      (r) =>
        [Number(r[tsIdx]), typeof r[levelIdx] === "number" ? (r[levelIdx] as number) : null] as [number, number | null],
    );
    const levels = hourly(rows, localOffset(day.startTimestampLocal, day.startTimestampGMT));
    return {
      date,
      charged: day.charged ?? null,
      drained: day.drained ?? null,
      hourly_level: levels.map((l) => ({ hour: l.hour, level: l.avg })),
      events: (day.bodyBatteryActivityEvent ?? []).map((e) => ({
        type: e.eventType,
        start_gmt: e.eventStartTimeGmt ?? null,
        duration_min: e.durationInMilliseconds ? Math.round(e.durationInMilliseconds / 60_000) : null,
        impact: e.bodyBatteryImpact ?? null,
        note: e.shortFeedback ?? null,
      })),
    };
  });
}

export async function activitySplits(userId: string, activityId: number) {
  return cached(userId, `splits:${activityId}`, async () => {
    const live = await getActivityLiveDetails(userId, activityId);
    if (!live) return { activityId, error: "No live details for this activity." };
    return {
      activityId,
      splits: live.splits.map((s) => ({
        type: s.type,
        count: s.count,
        distance_km: s.distanceM ? Math.round(s.distanceM / 100) / 10 : null,
        duration_min: s.durationS ? Math.round(s.durationS / 6) / 10 : null,
        avg_hr: s.avgHr,
      })),
      extra: live.metrics,
    };
  });
}
