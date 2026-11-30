import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import {
  compare,
  fitnessTrend,
  loadRatio,
  loadTrend,
  recoverySignals,
  type TrainingStatus,
  trainingStatus,
} from "@/lib/dashboard";
import type { SportKey } from "@/lib/format";
import { getDb } from "../db/client";
import { activity, dailySummary, hrv, sleep, vo2max } from "../db/schema";
import { getOverviewFacts, getZoneMix } from "./dashboard";

/**
 * Read-only data for the coach's tools: small, LLM-friendly rows (metric units, explicit unit
 * names in the keys). Every query is scoped to the user from the session.
 */

const r1 = (v: number | null | undefined) => (v == null ? null : Math.round(v * 10) / 10);
const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

export type DateWindow = { from?: string; to?: string };
const window = (w: DateWindow, defaultDays: number) => ({
  from: w.from ?? daysAgo(defaultDays - 1),
  to: w.to ?? today(),
});

export async function listActivitiesForCoach(
  userId: string,
  opts: DateWindow & { sports?: SportKey[]; limit?: number },
) {
  const { from, to } = window(opts, 28);
  const rows = await getDb()
    .select({
      id: activity.id,
      date: activity.localDate,
      sport: activity.sport,
      name: activity.name,
      distanceM: activity.distanceM,
      durationS: activity.durationS,
      movingS: activity.movingS,
      avgHr: activity.avgHr,
      load: activity.trainingLoad,
      aerobicTe: activity.aerobicTe,
      elevationM: activity.elevationGainM,
    })
    .from(activity)
    .where(
      and(
        eq(activity.userId, userId),
        gte(activity.localDate, from),
        lte(activity.localDate, to),
        opts.sports?.length ? inArray(activity.sport, opts.sports) : undefined,
      ),
    )
    .orderBy(desc(activity.startTime))
    .limit(Math.min(opts.limit ?? 30, 60));
  return {
    from,
    to,
    count: rows.length,
    activities: rows.map((a) => ({
      id: a.id,
      date: a.date,
      sport: a.sport,
      name: a.name,
      distance_km: a.distanceM ? r1(a.distanceM / 1000) : null,
      duration_min: a.durationS ? Math.round(a.durationS / 60) : null,
      pace_min_per_km:
        a.sport === "run" && a.distanceM && (a.movingS ?? a.durationS)
          ? r1((a.movingS ?? a.durationS ?? 0) / 60 / (a.distanceM / 1000))
          : null,
      speed_kmh:
        a.sport === "bike" && a.distanceM && (a.movingS ?? a.durationS)
          ? r1(a.distanceM / 1000 / ((a.movingS ?? a.durationS ?? 1) / 3600))
          : null,
      avg_hr: a.avgHr,
      training_load: r1(a.load),
      aerobic_te: r1(a.aerobicTe),
      elevation_m: r1(a.elevationM),
    })),
  };
}

export async function dailyWellness(userId: string, w: DateWindow) {
  const { from, to } = window(w, 14);
  const rows = await getDb()
    .select({
      day: dailySummary.day,
      steps: dailySummary.steps,
      restingHr: dailySummary.restingHr,
      stress: dailySummary.avgStress,
      bbHigh: dailySummary.bodyBatteryHigh,
      bbLow: dailySummary.bodyBatteryLow,
    })
    .from(dailySummary)
    .where(and(eq(dailySummary.userId, userId), gte(dailySummary.day, from), lte(dailySummary.day, to)))
    .orderBy(dailySummary.day)
    .limit(92);
  return {
    from,
    to,
    days: rows.map((d) => ({
      day: d.day,
      steps: d.steps,
      resting_hr_bpm: d.restingHr,
      avg_stress: d.stress,
      body_battery_high: d.bbHigh,
      body_battery_low: d.bbLow,
    })),
  };
}

export async function sleepNights(userId: string, w: DateWindow) {
  const { from, to } = window(w, 14);
  const rows = await getDb()
    .select({
      night: sleep.night,
      sleepS: sleep.sleepS,
      score: sleep.score,
      deepS: sleep.deepS,
      remS: sleep.remS,
      awakeS: sleep.awakeS,
    })
    .from(sleep)
    .where(and(eq(sleep.userId, userId), gte(sleep.night, from), lte(sleep.night, to)))
    .orderBy(sleep.night)
    .limit(92);
  const h = (s: number | null) => (s ? r1(s / 3600) : null);
  return {
    from,
    to,
    nights: rows.map((n) => ({
      night: n.night,
      asleep_h: h(n.sleepS),
      score: n.score,
      deep_h: h(n.deepS),
      rem_h: h(n.remS),
      awake_h: h(n.awakeS),
    })),
  };
}

export async function hrvNights(userId: string, w: DateWindow) {
  const { from, to } = window(w, 14);
  const rows = await getDb()
    .select({
      day: hrv.day,
      value: hrv.lastNightAvg,
      low: hrv.baselineLow,
      high: hrv.baselineHigh,
      status: hrv.status,
    })
    .from(hrv)
    .where(and(eq(hrv.userId, userId), gte(hrv.day, from), lte(hrv.day, to)))
    .orderBy(hrv.day)
    .limit(92);
  return {
    from,
    to,
    nights: rows.map((n) => ({
      day: n.day,
      hrv_ms: n.value,
      baseline_ms: n.low != null ? `${n.low}-${n.high}` : null,
      status: n.status,
    })),
  };
}

export async function vo2maxHistory(userId: string, w: DateWindow) {
  const { from, to } = window(w, 182);
  const rows = await getDb()
    .select({ day: vo2max.day, running: vo2max.generic, cycling: vo2max.cycling })
    .from(vo2max)
    .where(and(eq(vo2max.userId, userId), gte(vo2max.day, from), lte(vo2max.day, to)))
    .orderBy(vo2max.day)
    .limit(120);
  return { from, to, estimates: rows };
}

/** Load, intensity and recovery for the last `days`, with the computed training status. */
export async function trainingAssessment(userId: string, days: number) {
  const [facts, zones] = await Promise.all([getOverviewFacts(userId, days), getZoneMix(userId, days)]);
  const ratio = loadRatio(facts.load.acuteNow, facts.load.chronicNow);
  const fitness = fitnessTrend(facts.load.chronicNow, facts.load.chronicBefore);
  const sleepScore = compare(facts.sleep.score.current, facts.sleep.score.previous, "up", 0.5);
  const restingHr = compare(facts.recovery.restingHr.current, facts.recovery.restingHr.previous, "down", 0.4);
  const stress = compare(facts.recovery.stress.current, facts.recovery.stress.previous, "down", 0.5);
  const bodyBattery = compare(facts.recovery.bodyBattery.current, facts.recovery.bodyBattery.previous, "up", 0.5);
  const signals = recoverySignals({
    hrvNights: facts.hrv.nights,
    hrvNightsBelow: facts.hrv.nightsBelow,
    restingHrDelta: restingHr.delta,
    sleepScoreDelta: sleepScore.delta,
    stressDelta: stress.delta,
    bodyBatteryDelta: bodyBattery.delta,
    sleepHours: facts.sleep.hours.current,
  });
  const status: TrainingStatus = trainingStatus({ ratio: ratio.ratio, fitness, warnings: signals.warnings });
  const share = (from: number, to: number, key: "current" | "previous") =>
    r1(zones.slice(from, to + 1).reduce((s, z) => s + z[key], 0));
  const pair = (p: { current: number | null; previous: number | null }) => ({
    now: r1(p.current),
    before: r1(p.previous),
  });

  return {
    period_days: days,
    compared_with: `the previous ${days} days`,
    training_status: { status: status.label, reasons: status.reasons },
    load: {
      ratio_last_7_days_vs_usual_week: r1(ratio.ratio),
      state: ratio.band,
      trend: loadTrend(facts.load.acuteNow, facts.load.acuteBefore).label,
      fitness_trend_28_day_load: fitness,
      last_7_days_load: Math.round(facts.load.acuteNow),
      usual_week_load: Math.round(facts.load.chronicNow / 4),
    },
    volume_per_sport: facts.training
      .filter((t) => t.perWeek.current > 0 || t.perWeek.previous > 0)
      .map((t) => ({
        sport: t.sport,
        hours_per_week: pair(t.perWeek),
        sessions: { now: t.sessions.current, before: t.sessions.previous },
        typical_session_min: t.typicalMin == null ? null : Math.round(t.typicalMin),
        longest_session_min: t.longestMin == null ? null : Math.round(t.longestMin),
      })),
    intensity: {
      easy_share_pct_z1_z2: { now: share(0, 1, "current"), before: share(0, 1, "previous") },
      hard_share_pct_z4_z5: { now: share(3, 4, "current"), before: share(3, 4, "previous") },
    },
    last_7_days: facts.lastWeek,
    recovery: {
      warnings: signals.warnings,
      notes: signals.notes,
      sleep_score: pair(facts.sleep.score),
      sleep_hours: pair(facts.sleep.hours),
      resting_hr_bpm: pair(facts.recovery.restingHr),
      stress: pair(facts.recovery.stress),
      body_battery_high: pair(facts.recovery.bodyBattery),
      hrv_avg_ms: r1(facts.hrv.avg),
    },
  };
}

/** Newest stored day per data type, to tell the user when data is stale (sync is manual). */
export async function dataFreshness(userId: string) {
  const db = getDb();
  const [[a], [d], [s]] = await Promise.all([
    db
      .select({ v: sql<string | null>`max(${activity.localDate})` })
      .from(activity)
      .where(eq(activity.userId, userId)),
    db
      .select({ v: sql<string | null>`max(${dailySummary.day})` })
      .from(dailySummary)
      .where(eq(dailySummary.userId, userId)),
    db
      .select({ v: sql<string | null>`max(${sleep.night})` })
      .from(sleep)
      .where(eq(sleep.userId, userId)),
  ]);
  return { latest_activity: a?.v ?? null, latest_daily_summary: d?.v ?? null, latest_sleep: s?.v ?? null };
}
