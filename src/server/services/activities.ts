import { and, asc, desc, eq, gte, ilike, inArray, type SQL, sql } from "drizzle-orm";
import type { ActivityPrefs, ActivityQuery, ActivityRowView, GroupSummary } from "@/lib/tables/activities";
import { PAGE_SIZE } from "@/lib/tables/activities";
import { garminGet } from "../connectors/garmin/client";
import { getDb } from "../db/client";
import { activity } from "../db/schema";
import { getGarminAccessToken } from "./garmin-connection";

const RANGE_DAYS: Record<ActivityQuery["range"], number | null> = { "4w": 28, "12w": 84, "1y": 365, all: null };

const sortColumns = {
  date: activity.startTime,
  distance: activity.distanceM,
  duration: activity.durationS,
  hr: activity.avgHr,
  load: activity.trainingLoad,
} as const;

function filters(userId: string, query: ActivityQuery): SQL | undefined {
  const conditions: SQL[] = [eq(activity.userId, userId)];
  if (query.sport.length) conditions.push(inArray(activity.sport, query.sport));
  const days = RANGE_DAYS[query.range];
  if (days) conditions.push(gte(activity.localDate, sql`(current_date - ${days - 1}::int)`));
  if (query.q) conditions.push(ilike(activity.name, `%${query.q.replace(/[%_]/g, "\\$&")}%`));
  return and(...conditions);
}

const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const weekLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function groupLabel(key: string, group: ActivityPrefs["group"]) {
  const date = new Date(`${key}T00:00:00Z`);
  return group === "month" ? monthLabel.format(date) : `Week of ${weekLabel.format(date)}`;
}

/**
 * One page of activities for the table, with totals for the groups (weeks or months) on that page.
 * Grouping only applies when sorted by date; any other sort shows a flat list.
 */
export async function listActivities(userId: string, query: ActivityQuery, group: ActivityPrefs["group"]) {
  const db = getDb();
  const where = filters(userId, query);
  const grouped = group !== "none" && query.sort === "date";
  const groupExpr =
    group === "month"
      ? sql<string>`to_char(date_trunc('month', ${activity.localDate}), 'YYYY-MM-DD')`
      : sql<string>`to_char(date_trunc('week', ${activity.localDate}), 'YYYY-MM-DD')`;
  const orderColumn = sortColumns[query.sort];
  const order = query.dir === "asc" ? asc(orderColumn) : sql`${orderColumn} desc nulls last`;

  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: activity.id,
        sport: activity.sport,
        typeKey: activity.typeKey,
        name: activity.name,
        localDate: activity.localDate,
        distanceM: activity.distanceM,
        durationS: activity.durationS,
        movingS: activity.movingS,
        avgHr: activity.avgHr,
        trainingLoad: activity.trainingLoad,
        aerobicTe: activity.aerobicTe,
        anaerobicTe: activity.anaerobicTe,
        elevationGainM: activity.elevationGainM,
        calories: activity.calories,
        groupKey: groupExpr,
      })
      .from(activity)
      .where(where)
      .orderBy(order, desc(activity.id))
      .limit(PAGE_SIZE)
      .offset((query.page - 1) * PAGE_SIZE),
    db.select({ n: sql<number>`count(*)::int` }).from(activity).where(where),
  ]);

  let groups: GroupSummary[] = [];
  const keys = [...new Set(rows.map((r) => r.groupKey))];
  if (grouped && keys.length) {
    const totals = await db
      .select({
        key: groupExpr,
        count: sql<number>`count(*)::int`,
        distanceM: sql<number>`coalesce(sum(${activity.distanceM}), 0)::float`,
        durationS: sql<number>`coalesce(sum(${activity.durationS}), 0)::float`,
        load: sql<number>`coalesce(sum(${activity.trainingLoad}), 0)::float`,
      })
      .from(activity)
      .where(and(where, inArray(groupExpr, keys)))
      .groupBy(groupExpr);
    groups = totals.map((t) => ({ ...t, label: groupLabel(t.key, group) }));
  }

  return {
    rows: rows as ActivityRowView[],
    total: total?.n ?? 0,
    groups,
    grouped,
  };
}

export async function getActivity(userId: string, id: number) {
  const [row] = await getDb()
    .select()
    .from(activity)
    .where(and(eq(activity.userId, userId), eq(activity.id, id)))
    .limit(1);
  return row ?? null;
}

export type ActivityDetail = NonNullable<Awaited<ReturnType<typeof getActivity>>>;

/**
 * Live details from Garmin (not stored): split summaries and extra metrics.
 * Fetched only when someone opens an activity.
 */
export async function getActivityLiveDetails(userId: string, id: number) {
  const token = await getGarminAccessToken(userId);
  const detail = await garminGet(token, "/activity-service/activity/{activityId}", { path: { activityId: id } });
  if (!detail) return null;
  const summary = detail.summaryDTO;
  return {
    splits: (detail.splitSummaries ?? []).map((s) => ({
      type: s.splitType ?? "OTHER",
      count: s.noOfSplits ?? null,
      distanceM: s.distance ?? null,
      durationS: s.duration ?? null,
      avgHr: s.averageHR ?? null,
    })),
    // Only what isn't stored already (the stored summary covers HR, power, cadence, Body Battery…).
    metrics: {
      avgTemperature: summary?.averageTemperature ?? null,
      avgRespiration: summary?.avgRespirationRate ?? null,
      recoveryHeartRate: summary?.recoveryHeartRate ?? null,
      /** Garmin stores RPE as 10–100 */
      perceivedEffort: summary?.directWorkoutRpe ?? null,
      /** 0, 25, 50, 75 or 100 */
      feel: summary?.directWorkoutFeel ?? null,
      locationName: detail.locationName ?? null,
    },
  };
}
