/**
 * Dashboard queries. Aggregations happen in SQL (date_trunc, window functions); pages pass the
 * results to client chart components.
 */
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { BESTS, looksLikeRace, type PersonalBest, raceClassFor } from "@/lib/dashboard";
import { getDb } from "../db/client";
import { activity, activityFlag, dailySummary, hrv, sleep, vo2max } from "../db/schema";

const since = (days: number) => sql`(current_date - ${days - 1}::int)`;

// ─── Overview ────────────────────────────────────────────────────────────────

export async function getToday(userId: string) {
  const db = getDb();
  const [[lastSleep], [lastHrv], [today], [restingAvg]] = await Promise.all([
    db.select().from(sleep).where(eq(sleep.userId, userId)).orderBy(desc(sleep.night)).limit(1),
    db.select().from(hrv).where(eq(hrv.userId, userId)).orderBy(desc(hrv.day)).limit(1),
    db.select().from(dailySummary).where(eq(dailySummary.userId, userId)).orderBy(desc(dailySummary.day)).limit(1),
    db
      .select({ avg: sql<number | null>`avg(${dailySummary.restingHr})::float` })
      .from(dailySummary)
      .where(and(eq(dailySummary.userId, userId), gte(dailySummary.day, since(7)))),
  ]);
  return {
    sleep: lastSleep
      ? {
          night: lastSleep.night,
          sleepS: lastSleep.sleepS,
          score: lastSleep.score,
          deepS: lastSleep.deepS,
          lightS: lastSleep.lightS,
          remS: lastSleep.remS,
          awakeS: lastSleep.awakeS,
        }
      : null,
    hrv: lastHrv
      ? {
          day: lastHrv.day,
          value: lastHrv.lastNightAvg,
          status: lastHrv.status,
          baselineLow: lastHrv.baselineLow,
          baselineHigh: lastHrv.baselineHigh,
        }
      : null,
    day: today
      ? {
          day: today.day,
          restingHr: today.restingHr,
          bodyBatteryHigh: today.bodyBatteryHigh,
          bodyBatteryCharged: today.bodyBatteryCharged,
          steps: today.steps,
        }
      : null,
    restingHr7d: restingAvg?.avg ?? null,
  };
}

/** Hours per sport per week over the range (for the stacked volume chart). */
export async function getWeeklyVolume(userId: string, days: number) {
  const week = sql<string>`to_char(date_trunc('week', ${activity.localDate}), 'YYYY-MM-DD')`;
  const rows = await getDb()
    .select({
      week,
      sport: activity.sport,
      hours: sql<number>`coalesce(sum(${activity.durationS}), 0)::float / 3600`,
      distanceM: sql<number>`coalesce(sum(${activity.distanceM}), 0)::float`,
      count: sql<number>`count(*)::int`,
    })
    .from(activity)
    .where(and(eq(activity.userId, userId), gte(activity.localDate, since(days))))
    .groupBy(week, activity.sport)
    .orderBy(week);
  return rows;
}

/** Daily load with rolling 7-day (acute) and 28-day (chronic) sums, for every day in the range. */
export async function getLoadSeries(userId: string, days: number) {
  const result = await getDb().execute<{ day: string; load: number; acute: number; chronic: number }>(sql`
    with days as (
      select d::date as day from generate_series(current_date - ${days + 27}::int, current_date, interval '1 day') d
    ),
    loads as (
      select ${activity.localDate} as day, sum(${activity.trainingLoad}) as load
      from ${activity}
      where ${activity.userId} = ${userId} and ${activity.localDate} >= current_date - ${days + 27}::int
      group by 1
    ),
    series as (
      select days.day, coalesce(loads.load, 0)::float as load,
        sum(coalesce(loads.load, 0)) over (order by days.day rows between 6 preceding and current row)::float as acute,
        sum(coalesce(loads.load, 0)) over (order by days.day rows between 27 preceding and current row)::float as chronic
      from days left join loads using (day)
    )
    select to_char(day, 'YYYY-MM-DD') as day, load, acute, chronic from series
    where day >= current_date - ${days - 1}::int order by day`);
  return result.rows;
}

export async function getRecentActivities(userId: string, limit = 5) {
  return getDb()
    .select({
      id: activity.id,
      sport: activity.sport,
      name: activity.name,
      localDate: activity.localDate,
      distanceM: activity.distanceM,
      durationS: activity.durationS,
      movingS: activity.movingS,
      trainingLoad: activity.trainingLoad,
    })
    .from(activity)
    .where(eq(activity.userId, userId))
    .orderBy(desc(activity.startTime))
    .limit(limit);
}

// ─── Training ────────────────────────────────────────────────────────────────

/** Weekly time in each HR zone (hours). */
/** Share of time in each HR zone (%), this period vs the previous one of the same length. */
export async function getZoneMix(userId: string, days: number) {
  const curStart = sql`(current_date - ${days - 1}::int)`;
  const zone = (i: number, current: boolean) =>
    // The index must be an integer literal: a bound parameter is sent as text, which looks up a key, not an array slot.
    sql<number>`coalesce(sum((${activity.hrZoneSeconds}->>${sql.raw(String(Math.trunc(i)))})::float) filter (where ${activity.localDate} ${current ? sql`>=` : sql`<`} ${curStart}), 0)`;
  const [row] = await getDb()
    .select({
      c1: zone(0, true),
      c2: zone(1, true),
      c3: zone(2, true),
      c4: zone(3, true),
      c5: zone(4, true),
      p1: zone(0, false),
      p2: zone(1, false),
      p3: zone(2, false),
      p4: zone(3, false),
      p5: zone(4, false),
    })
    .from(activity)
    .where(and(eq(activity.userId, userId), gte(activity.localDate, since(days * 2))));
  const cur = [row?.c1, row?.c2, row?.c3, row?.c4, row?.c5].map(Number);
  const prev = [row?.p1, row?.p2, row?.p3, row?.p4, row?.p5].map(Number);
  const curTotal = cur.reduce((a, b) => a + b, 0);
  const prevTotal = prev.reduce((a, b) => a + b, 0);
  return cur.map((c, i) => ({
    zone: `Z${i + 1}`,
    current: curTotal ? (c / curTotal) * 100 : 0,
    previous: prevTotal ? ((prev[i] ?? 0) / prevTotal) * 100 : 0,
    currentHours: c / 3600,
  }));
}

export async function getVo2Series(userId: string, days: number) {
  return getDb()
    .select({ day: vo2max.day, generic: vo2max.generic, cycling: vo2max.cycling })
    .from(vo2max)
    .where(and(eq(vo2max.userId, userId), gte(vo2max.day, since(days))))
    .orderBy(vo2max.day);
}

// ─── Health ──────────────────────────────────────────────────────────────────

export async function getHealthSeries(userId: string, days: number) {
  const db = getDb();
  const [hrvRows, sleepRows, dailyRows] = await Promise.all([
    db
      .select({
        day: hrv.day,
        value: hrv.lastNightAvg,
        low: hrv.baselineLow,
        high: hrv.baselineHigh,
        status: hrv.status,
      })
      .from(hrv)
      .where(and(eq(hrv.userId, userId), gte(hrv.day, since(days))))
      .orderBy(hrv.day),
    db
      .select({
        day: sleep.night,
        hours: sql<number | null>`${sleep.sleepS}::float / 3600`,
        score: sleep.score,
        deep: sql<number | null>`${sleep.deepS}::float / 3600`,
        light: sql<number | null>`${sleep.lightS}::float / 3600`,
        rem: sql<number | null>`${sleep.remS}::float / 3600`,
        awake: sql<number | null>`${sleep.awakeS}::float / 3600`,
      })
      .from(sleep)
      .where(and(eq(sleep.userId, userId), gte(sleep.night, since(days))))
      .orderBy(sleep.night),
    db
      .select({
        day: dailySummary.day,
        restingHr: dailySummary.restingHr,
        stress: dailySummary.avgStress,
        bbHigh: dailySummary.bodyBatteryHigh,
        bbLow: dailySummary.bodyBatteryLow,
        steps: dailySummary.steps,
      })
      .from(dailySummary)
      .where(and(eq(dailySummary.userId, userId), gte(dailySummary.day, since(days))))
      .orderBy(dailySummary.day),
  ]);
  return { hrv: hrvRows, sleep: sleepRows, daily: dailyRows };
}

// ─── Trophies ────────────────────────────────────────────────────────────────

export type { BestAttempt, PersonalBest } from "@/lib/dashboard";

/** Each best with its top 5 attempts, all-time or since a date (e.g. this year). */
export async function getPersonalBests(userId: string, fromDate?: string): Promise<PersonalBest[]> {
  const db = getDb();
  return Promise.all(
    BESTS.map(async (def): Promise<PersonalBest> => {
      const value = sql<number>`(${activity.raw}->>${def.field})::float`;
      const rows = await db
        .select({
          value,
          activityId: activity.id,
          activityName: activity.name,
          date: activity.localDate,
          garminPr: sql<boolean>`coalesce((${activity.raw}->>'pr')::boolean, false)`,
        })
        .from(activity)
        .where(
          and(
            eq(activity.userId, userId),
            eq(activity.sport, def.sport),
            sql`(${activity.raw}->>${def.field})::float > 0`,
            fromDate ? gte(activity.localDate, fromDate) : undefined,
          ),
        )
        .orderBy(def.better === "min" ? sql`${value} asc` : sql`${value} desc`)
        .limit(5);
      const top = rows[0];
      return {
        ...def,
        value: top?.value ?? null,
        activityId: top?.activityId ?? null,
        activityName: top?.activityName ?? null,
        date: top?.date ?? null,
        garminPr: top?.garminPr ?? false,
        attempts: rows,
      };
    }),
  );
}

export type Race = {
  id: number;
  sport: "run" | "bike" | "swim";
  name: string | null;
  date: string;
  distanceM: number | null;
  durationS: number | null;
  movingS: number | null;
  classLabel: string | null;
  status: "confirmed" | "suggested";
  isPr: boolean;
};

/**
 * Races: confirmed (Garmin tag or the user marked it) and suggestions to confirm.
 * Dismissed suggestions are remembered in activity_flag and never shown again.
 */
export async function getRaces(userId: string): Promise<Race[]> {
  const db = getDb();
  const [candidates, flags] = await Promise.all([
    db
      .select({
        id: activity.id,
        sport: activity.sport,
        name: activity.name,
        date: activity.localDate,
        distanceM: activity.distanceM,
        durationS: activity.durationS,
        movingS: activity.movingS,
        eventType: sql<string | null>`${activity.raw}->'eventType'->>'typeKey'`,
      })
      .from(activity)
      .where(and(eq(activity.userId, userId), inArray(activity.sport, ["run", "bike", "swim"])))
      .orderBy(desc(activity.startTime)),
    db.select().from(activityFlag).where(eq(activityFlag.userId, userId)),
  ]);
  const flagById = new Map(flags.map((f) => [f.activityId, f]));

  const races: Race[] = [];
  for (const c of candidates) {
    const flag = flagById.get(c.id);
    const garminRace = c.eventType === "race";
    const isRace = flag ? flag.isRace : garminRace;
    const suggested = !flag && !garminRace && looksLikeRace(c);
    if (!isRace && !suggested) continue;
    races.push({
      id: c.id,
      sport: c.sport as Race["sport"],
      name: c.name,
      date: c.date,
      distanceM: c.distanceM,
      durationS: c.durationS,
      movingS: c.movingS,
      classLabel: raceClassFor(c.sport, c.distanceM)?.label ?? null,
      status: isRace ? "confirmed" : "suggested",
      isPr: false,
    });
  }

  // PR = fastest confirmed race in its distance class.
  const fastest = new Map<string, Race>();
  for (const r of races) {
    if (r.status !== "confirmed" || !r.classLabel || !r.durationS) continue;
    const key = `${r.sport}:${r.classLabel}`;
    const current = fastest.get(key);
    if (!current || (current.durationS ?? Infinity) > r.durationS) fastest.set(key, r);
  }
  for (const r of fastest.values()) r.isPr = true;
  return races;
}

export async function setRaceFlag(userId: string, activityId: number, isRace: boolean) {
  const [owned] = await getDb()
    .select({ id: activity.id })
    .from(activity)
    .where(and(eq(activity.userId, userId), eq(activity.id, activityId)))
    .limit(1);
  if (!owned) return;
  await getDb()
    .insert(activityFlag)
    .values({ userId, activityId, isRace, setBy: "user" })
    .onConflictDoUpdate({ target: [activityFlag.userId, activityFlag.activityId], set: { isRace, setBy: "user" } });
}

export async function getRaceFlag(userId: string, activityId: number) {
  const [flag] = await getDb()
    .select({ isRace: activityFlag.isRace })
    .from(activityFlag)
    .where(and(eq(activityFlag.userId, userId), eq(activityFlag.activityId, activityId)))
    .limit(1);
  return flag?.isRace ?? null;
}

// ─── Overview facts (this period vs the previous one of the same length) ────

type PeriodPair = { current: number | null; previous: number | null };

/**
 * Averages for the selected period and the period just before it, plus daily series for
 * sparklines. Example: 4 weeks compares the last 28 days with the 28 days before.
 */
export async function getOverviewFacts(userId: string, days: number) {
  const db = getDb();
  const prevStart = sql`(current_date - ${2 * days - 1}::int)`;
  const curStart = sql`(current_date - ${days - 1}::int)`;
  const pair = (expr: ReturnType<typeof sql>, day: ReturnType<typeof sql>) => ({
    current: sql<number | null>`avg(${expr}) filter (where ${day} >= ${curStart})::float`,
    previous: sql<number | null>`avg(${expr}) filter (where ${day} < ${curStart})::float`,
  });
  const flat = (p: Record<string, unknown>, key: string): PeriodPair => ({
    current: (p[`${key}_current`] as number | null) ?? null,
    previous: (p[`${key}_previous`] as number | null) ?? null,
  });
  const pairs = (exprs: Record<string, ReturnType<typeof sql>>, day: ReturnType<typeof sql>) =>
    Object.fromEntries(
      Object.entries(exprs).flatMap(([k, e]) => {
        const p = pair(e, day);
        return [
          [`${k}_current`, p.current],
          [`${k}_previous`, p.previous],
        ];
      }),
    );

  const sleepDay = sql`${sleep.night}`;
  const dailyDay = sql`${dailySummary.day}`;
  const vo2Day = sql`${vo2max.day}`;

  const [[sleepAgg], [dailyAgg], [vo2Agg], sleepSeries, dailySeries, vo2Series, sportHours, loadSeries] =
    await Promise.all([
      db
        .select(pairs({ score: sql`${sleep.score}`, hours: sql`${sleep.sleepS}::float / 3600` }, sleepDay))
        .from(sleep)
        .where(and(eq(sleep.userId, userId), gte(sleep.night, prevStart))),
      db
        .select(
          pairs(
            {
              stress: sql`${dailySummary.avgStress}`,
              bodyBattery: sql`${dailySummary.bodyBatteryHigh}`,
              restingHr: sql`${dailySummary.restingHr}`,
              steps: sql`${dailySummary.steps}`,
            },
            dailyDay,
          ),
        )
        .from(dailySummary)
        .where(and(eq(dailySummary.userId, userId), gte(dailySummary.day, prevStart))),
      db
        .select(pairs({ vo2: sql`${vo2max.generic}` }, vo2Day))
        .from(vo2max)
        .where(and(eq(vo2max.userId, userId), gte(vo2max.day, prevStart))),
      db
        .select({ day: sleep.night, score: sleep.score, hours: sql<number | null>`${sleep.sleepS}::float / 3600` })
        .from(sleep)
        .where(and(eq(sleep.userId, userId), gte(sleep.night, curStart)))
        .orderBy(sleep.night),
      db
        .select({
          day: dailySummary.day,
          stress: dailySummary.avgStress,
          bodyBattery: dailySummary.bodyBatteryHigh,
          restingHr: dailySummary.restingHr,
          steps: dailySummary.steps,
        })
        .from(dailySummary)
        .where(and(eq(dailySummary.userId, userId), gte(dailySummary.day, curStart)))
        .orderBy(dailySummary.day),
      db
        .select({ day: vo2max.day, value: vo2max.generic })
        .from(vo2max)
        .where(and(eq(vo2max.userId, userId), gte(vo2max.day, sql`(current_date - ${Math.max(days, 90) - 1}::int)`)))
        .orderBy(vo2max.day),
      db
        .select({
          sport: activity.sport,
          current: sql<number>`coalesce(sum(${activity.durationS}) filter (where ${activity.localDate} >= ${curStart}), 0)::float / 3600`,
          previous: sql<number>`coalesce(sum(${activity.durationS}) filter (where ${activity.localDate} < ${curStart}), 0)::float / 3600`,
          sessionsCurrent: sql<number>`(count(*) filter (where ${activity.localDate} >= ${curStart}))::int`,
          sessionsPrevious: sql<number>`(count(*) filter (where ${activity.localDate} < ${curStart}))::int`,
          longestMin: sql<
            number | null
          >`(max(${activity.durationS}) filter (where ${activity.localDate} >= ${curStart}))::float / 60`,
          typicalMin: sql<
            number | null
          >`(avg(${activity.durationS}) filter (where ${activity.localDate} >= ${curStart}))::float / 60`,
        })
        .from(activity)
        .where(and(eq(activity.userId, userId), gte(activity.localDate, prevStart)))
        .groupBy(activity.sport),
      // One extra day so the first point is the 7-day load just before the period started.
      getLoadSeries(userId, days + 1),
    ]);

  // HRV nights in the period and how many fell below the personal baseline.
  const [hrvAgg] = await db
    .select({
      nights: sql<number>`count(${hrv.lastNightAvg})::int`,
      below: sql<number>`(count(*) filter (where ${hrv.lastNightAvg} < ${hrv.baselineLow}))::int`,
      current: sql<number | null>`avg(${hrv.lastNightAvg})::float`,
    })
    .from(hrv)
    .where(and(eq(hrv.userId, userId), gte(hrv.day, curStart)));

  // Every session of the last 7 days, with its intensity from the HR zones.
  const lastWeek = await db
    .select({
      day: activity.localDate,
      sport: activity.sport,
      minutes: sql<number>`round(${activity.durationS}::numeric / 60)::int`,
      load: activity.trainingLoad,
      zones: activity.hrZoneSeconds,
    })
    .from(activity)
    .where(and(eq(activity.userId, userId), gte(activity.localDate, sql`(current_date - 6)`)))
    .orderBy(activity.startTime);

  const weeks = days / 7;
  const s = sleepAgg ?? {};
  const d = dailyAgg ?? {};
  return {
    sleep: { score: flat(s, "score"), hours: flat(s, "hours"), series: sleepSeries },
    recovery: {
      stress: flat(d, "stress"),
      bodyBattery: flat(d, "bodyBattery"),
      restingHr: flat(d, "restingHr"),
      series: dailySeries,
    },
    steps: { avg: flat(d, "steps"), series: dailySeries.map((r) => ({ day: r.day, value: r.steps })) },
    vo2: { avg: flat(vo2Agg ?? {}, "vo2"), series: vo2Series },
    training: sportHours.map((r) => ({
      sport: r.sport,
      perWeek: { current: r.current / weeks, previous: r.previous / weeks },
      sessions: { current: r.sessionsCurrent, previous: r.sessionsPrevious },
      longestMin: r.longestMin,
      typicalMin: r.typicalMin,
    })),
    load: {
      series: loadSeries.slice(1),
      acuteBefore: loadSeries[0]?.acute ?? 0,
      acuteNow: loadSeries.at(-1)?.acute ?? 0,
      chronicBefore: loadSeries[0]?.chronic ?? 0,
      chronicNow: loadSeries.at(-1)?.chronic ?? 0,
    },
    hrv: { nights: hrvAgg?.nights ?? 0, nightsBelow: hrvAgg?.below ?? 0, avg: hrvAgg?.current ?? null },
    lastWeek: {
      sessions: lastWeek.map((a) => ({
        day: a.day,
        sport: a.sport,
        minutes: a.minutes,
        load: a.load,
        intensity: intensityOf(a.zones),
      })),
      restDays: 7 - new Set(lastWeek.map((a) => a.day)).size,
    },
  };
}

export type OverviewFacts = Awaited<ReturnType<typeof getOverviewFacts>>;

/** easy / moderate / hard from time in HR zones (share of Z4–Z5, then Z3). */
function intensityOf(zones: unknown): "easy" | "moderate" | "hard" | "unknown" {
  if (!Array.isArray(zones)) return "unknown";
  const z = zones.map((v) => (typeof v === "number" ? v : 0));
  const total = z.reduce((a, b) => a + b, 0);
  if (!total) return "unknown";
  const hard = ((z[3] ?? 0) + (z[4] ?? 0)) / total;
  const moderate = (z[2] ?? 0) / total;
  if (hard >= 0.2) return "hard";
  if (hard + moderate >= 0.35) return "moderate";
  return "easy";
}
