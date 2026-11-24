import { and, asc, eq, gte, inArray, type SQL, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { PAGE_SIZE } from "@/lib/tables/activities";
import type { DailyGroup, DailyPrefs, DailyQuery, DailyRow, DailyTableKey } from "@/lib/tables/daily";
import { getDb } from "../db/client";
import { dailySummary, hrv, sleep, vo2max } from "../db/schema";

const RANGE_DAYS: Record<DailyQuery["range"], number | null> = { "4w": 28, "12w": 84, "1y": 365, all: null };

type TableConfig = {
  /** Date column of the base table */
  day: AnyPgColumn;
  userId: AnyPgColumn;
  /** Output field → column (every field is sortable) */
  columns: Record<string, AnyPgColumn>;
  /** Fields averaged in group headers */
  averages: string[];
};

const configs: Record<DailyTableKey, TableConfig> = {
  daily: {
    day: dailySummary.day,
    userId: dailySummary.userId,
    columns: {
      steps: dailySummary.steps,
      restingHr: dailySummary.restingHr,
      minHr: dailySummary.minHr,
      maxHr: dailySummary.maxHr,
      avgStress: dailySummary.avgStress,
      bodyBatteryHigh: dailySummary.bodyBatteryHigh,
      bodyBatteryLow: dailySummary.bodyBatteryLow,
      bodyBatteryCharged: dailySummary.bodyBatteryCharged,
      bodyBatteryDrained: dailySummary.bodyBatteryDrained,
      intensityModerate: dailySummary.intensityModerate,
      intensityVigorous: dailySummary.intensityVigorous,
      caloriesTotal: dailySummary.caloriesTotal,
      caloriesActive: dailySummary.caloriesActive,
      respirationAvg: dailySummary.respirationAvg,
      spo2Avg: dailySummary.spo2Avg,
    },
    averages: ["steps", "restingHr", "avgStress"],
  },
  sleep: {
    day: sleep.night,
    userId: sleep.userId,
    columns: {
      sleepS: sleep.sleepS,
      score: sleep.score,
      deepS: sleep.deepS,
      lightS: sleep.lightS,
      remS: sleep.remS,
      awakeS: sleep.awakeS,
      avgHr: sleep.avgHr,
      avgSpo2: sleep.avgSpo2,
      avgRespiration: sleep.avgRespiration,
      avgStress: sleep.avgStress,
    },
    averages: ["sleepS", "score"],
  },
  hrv: {
    day: hrv.day,
    userId: hrv.userId,
    columns: {
      lastNightAvg: hrv.lastNightAvg,
      lastNight5MinHigh: hrv.lastNight5MinHigh,
      weeklyAvg: hrv.weeklyAvg,
      baselineLow: hrv.baselineLow,
      baselineHigh: hrv.baselineHigh,
      status: hrv.status,
      vo2Generic: vo2max.generic,
      vo2Cycling: vo2max.cycling,
    },
    averages: ["lastNightAvg"],
  },
};

const baseTables = { daily: dailySummary, sleep, hrv } as const;

/** HRV rows also carry that day's VO2 max (a separate Garmin endpoint). */
function baseQuery(key: DailyTableKey, fields: Record<string, AnyPgColumn | SQL>) {
  const db = getDb();
  if (key === "hrv") {
    return db
      .select(fields)
      .from(hrv)
      .leftJoin(vo2max, and(eq(vo2max.userId, hrv.userId), eq(vo2max.day, hrv.day)))
      .$dynamic();
  }
  return db.select(fields).from(baseTables[key]).$dynamic();
}

const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const weekLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** One page of a day-based table, with averages for the weeks or months on the page. */
export async function listDailyTable(
  key: DailyTableKey,
  userId: string,
  query: DailyQuery,
  group: DailyPrefs["group"],
) {
  const db = getDb();
  const config = configs[key];
  const baseTable = baseTables[key];

  const conditions: SQL[] = [eq(config.userId, userId)];
  const days = RANGE_DAYS[query.range];
  if (days) conditions.push(gte(config.day, sql`(current_date - ${days - 1}::int)`));
  const where = and(...conditions);

  const sortColumn = query.sort === "day" ? config.day : (config.columns[query.sort] ?? config.day);
  const order = query.dir === "asc" ? asc(sortColumn) : sql`${sortColumn} desc nulls last`;
  const grouped = group !== "none" && (query.sort === "day" || !(query.sort in config.columns));
  const groupExpr =
    group === "month"
      ? sql<string>`to_char(date_trunc('month', ${config.day}), 'YYYY-MM-DD')`
      : sql<string>`to_char(date_trunc('week', ${config.day}), 'YYYY-MM-DD')`;

  const fields = { day: config.day, groupKey: groupExpr, ...config.columns };
  const rows = (await baseQuery(key, fields)
    .where(where)
    .orderBy(order, sql`${config.day} desc`)
    .limit(PAGE_SIZE)
    .offset((query.page - 1) * PAGE_SIZE)) as DailyRow[];

  const [total] = await db.select({ n: sql<number>`count(*)::int` }).from(baseTable).where(where);

  let groups: DailyGroup[] = [];
  const keys = [...new Set(rows.map((r) => r.groupKey))];
  if (grouped && keys.length) {
    const averages = Object.fromEntries(
      config.averages.map((field) => [field, sql<number | null>`avg(${config.columns[field]})::float`]),
    );
    const totals = (await db
      .select({ key: groupExpr, count: sql<number>`count(*)::int`, ...averages })
      .from(baseTable)
      .where(and(where, inArray(groupExpr, keys)))
      .groupBy(groupExpr)) as Array<{ key: string; count: number } & Record<string, number | null>>;
    groups = totals.map(({ key: groupKey, count, ...avg }) => ({
      key: groupKey,
      count,
      label:
        group === "month"
          ? monthLabel.format(new Date(`${groupKey}T00:00:00Z`))
          : `Week of ${weekLabel.format(new Date(`${groupKey}T00:00:00Z`))}`,
      averages: avg as Record<string, number | null>,
    }));
  }

  return { rows, total: total?.n ?? 0, groups, grouped };
}
