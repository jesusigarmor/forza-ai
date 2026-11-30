/**
 * Pure mapping from Garmin payloads to our rows: promoted columns + the full payload in `raw`.
 */
import type { components } from "./api-types";

type Schemas = components["schemas"];
type Sport = "run" | "bike" | "swim" | "strength" | "other";

export function sportFromTypeKey(typeKey: string | undefined | null): Sport {
  const key = (typeKey ?? "").toLowerCase();
  if (key.includes("run")) return "run"; // running, trail_running, treadmill_running…
  if (key.includes("cycl") || key.includes("bik") || key.includes("ride")) return "bike";
  if (key.includes("swim")) return "swim";
  if (key.includes("strength") || key.includes("weight")) return "strength";
  return "other";
}

/** "2026-11-22 08:14:03" (GMT) → Date */
export function parseGmt(value: string | undefined | null): Date | null {
  if (!value) return null;
  const date = new Date(`${value.replace(" ", "T")}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const int = (v: unknown) => {
  const n = num(v);
  return n === null ? null : Math.round(n);
};

export function toActivityRow(a: Schemas["SummarizedActivityDTO"], userId: string) {
  const startTime = parseGmt(a.startTimeGMT) ?? (a.beginTimestamp ? new Date(a.beginTimestamp) : null);
  if (!a.activityId || !startTime) return null;
  const zones = [a.hrTimeInZone_1, a.hrTimeInZone_2, a.hrTimeInZone_3, a.hrTimeInZone_4, a.hrTimeInZone_5];
  return {
    id: a.activityId,
    userId,
    sport: sportFromTypeKey(a.activityType?.typeKey),
    typeKey: a.activityType?.typeKey ?? null,
    name: a.activityName ?? null,
    startTime,
    localDate: (a.startTimeLocal ?? a.startTimeGMT ?? startTime.toISOString()).slice(0, 10),
    distanceM: num(a.distance),
    durationS: num(a.duration),
    movingS: num(a.movingDuration),
    elevationGainM: num(a.elevationGain),
    avgHr: num(a.averageHR),
    maxHr: num(a.maxHR),
    calories: num(a.calories),
    avgSpeedMs: num(a.averageSpeed),
    avgPower: num(a.avgPower),
    trainingLoad: num(a.activityTrainingLoad),
    aerobicTe: num(a.aerobicTrainingEffect),
    anaerobicTe: num(a.anaerobicTrainingEffect),
    vo2max: num(a.vO2MaxValue),
    hrZoneSeconds: zones.some((z) => typeof z === "number") ? zones.map((z) => num(z) ?? 0) : null,
    raw: a,
  };
}

export function toDailySummaryRow(d: Schemas["UserDailySummaryV2DTO"], userId: string) {
  if (!d.calendarDate) return null;
  return {
    userId,
    day: d.calendarDate,
    steps: int(d.movement?.steps?.value),
    restingHr: int(d.heartRate?.restingValue),
    minHr: int(d.heartRate?.minValue),
    maxHr: int(d.heartRate?.maxValue),
    avgStress: int(d.stress?.avgLevel),
    bodyBatteryHigh: int(d.bodyBattery?.maxValue),
    bodyBatteryLow: int(d.bodyBattery?.minValue),
    bodyBatteryCharged: int(d.bodyBattery?.chargedValue),
    bodyBatteryDrained: int(d.bodyBattery?.drainedValue),
    intensityModerate: int(d.intensityMinutes?.moderate),
    intensityVigorous: int(d.intensityMinutes?.vigorous),
    caloriesTotal: num(d.calories?.burnedTotal),
    caloriesActive: num(d.calories?.burnedActive),
    respirationAvg: num(d.respiration?.avgValue),
    spo2Avg: num(d.pulseOx?.avgValue),
    raw: d,
  };
}

export function toSleepRow(s: Schemas["DailySleepDTO"], userId: string) {
  if (!s.calendarDate) return null;
  const scores = s.sleepScores as Record<string, { value?: number } | undefined> | undefined;
  return {
    userId,
    night: s.calendarDate,
    sleepS: int(s.sleepTimeSeconds),
    deepS: int(s.deepSleepSeconds),
    lightS: int(s.lightSleepSeconds),
    remS: int(s.remSleepSeconds),
    awakeS: int(s.awakeSleepSeconds),
    score: int(scores?.overall?.value),
    avgHr: num(s.avgHeartRate),
    avgSpo2: num(s.averageSpO2Value),
    avgRespiration: num(s.averageRespirationValue),
    avgStress: num(s.avgSleepStress),
    raw: s,
  };
}

export function toHrvRow(h: Schemas["HrvSummaryDTO"], userId: string) {
  if (!h.calendarDate) return null;
  return {
    userId,
    day: h.calendarDate,
    lastNightAvg: int(h.lastNightAvg),
    lastNight5MinHigh: int(h.lastNight5MinHigh),
    weeklyAvg: int(h.weeklyAvg),
    baselineLow: int(h.baseline?.balancedLow),
    baselineHigh: int(h.baseline?.balancedUpper),
    status: h.status ?? null,
    raw: h,
  };
}

export function toVo2maxRow(v: Schemas["MaxMetDTO"], userId: string) {
  const day = v.generic?.calendarDate ?? v.cycling?.calendarDate;
  if (!day) return null;
  return {
    userId,
    day,
    generic: num(v.generic?.vo2MaxPreciseValue ?? v.generic?.vo2MaxValue),
    cycling: num(v.cycling?.vo2MaxPreciseValue ?? v.cycling?.vo2MaxValue),
    raw: v,
  };
}
