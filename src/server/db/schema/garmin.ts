/**
 * Data synced from Garmin. Each table promotes the columns we query on and keeps the full
 * Garmin payload in `raw` (jsonb), so promoting another field later is just a migration.
 * Primary keys make every upsert idempotent (safe for QStash's at-least-once delivery).
 */
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

const userId = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });
const syncedAt = () =>
  timestamp("synced_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const sports = ["run", "bike", "swim", "strength", "other"] as const;
export type Sport = (typeof sports)[number];

export const activity = pgTable(
  "activity",
  {
    /** Garmin activityId */
    id: bigint("id", { mode: "number" }).primaryKey(),
    userId: userId(),
    sport: text("sport", { enum: sports }).notNull(),
    typeKey: text("type_key"),
    name: text("name"),
    startTime: timestamp("start_time", { withTimezone: true }).notNull(),
    /** Local calendar date of the start, for grouping by day/week */
    localDate: date("local_date").notNull(),
    distanceM: real("distance_m"),
    durationS: real("duration_s"),
    movingS: real("moving_s"),
    elevationGainM: real("elevation_gain_m"),
    avgHr: real("avg_hr"),
    maxHr: real("max_hr"),
    calories: real("calories"),
    avgSpeedMs: real("avg_speed_ms"),
    avgPower: real("avg_power"),
    trainingLoad: real("training_load"),
    aerobicTe: real("aerobic_te"),
    anaerobicTe: real("anaerobic_te"),
    vo2max: real("vo2max"),
    /** Seconds in HR zones 1..5 */
    hrZoneSeconds: jsonb("hr_zone_seconds").$type<number[]>(),
    raw: jsonb("raw").notNull(),
    syncedAt: syncedAt(),
  },
  (t) => [index("activity_user_start_idx").on(t.userId, t.startTime)],
);

export const dailySummary = pgTable(
  "daily_summary",
  {
    userId: userId(),
    day: date("day").notNull(),
    steps: integer("steps"),
    restingHr: integer("resting_hr"),
    minHr: integer("min_hr"),
    maxHr: integer("max_hr"),
    avgStress: integer("avg_stress"),
    bodyBatteryHigh: integer("body_battery_high"),
    bodyBatteryLow: integer("body_battery_low"),
    bodyBatteryCharged: integer("body_battery_charged"),
    bodyBatteryDrained: integer("body_battery_drained"),
    intensityModerate: integer("intensity_moderate"),
    intensityVigorous: integer("intensity_vigorous"),
    caloriesTotal: real("calories_total"),
    caloriesActive: real("calories_active"),
    respirationAvg: real("respiration_avg"),
    spo2Avg: real("spo2_avg"),
    raw: jsonb("raw").notNull(),
    syncedAt: syncedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

export const sleep = pgTable(
  "sleep",
  {
    userId: userId(),
    /** Garmin's calendarDate: the morning the night ended */
    night: date("night").notNull(),
    sleepS: integer("sleep_s"),
    deepS: integer("deep_s"),
    lightS: integer("light_s"),
    remS: integer("rem_s"),
    awakeS: integer("awake_s"),
    score: integer("score"),
    avgHr: real("avg_hr"),
    avgSpo2: real("avg_spo2"),
    avgRespiration: real("avg_respiration"),
    avgStress: real("avg_stress"),
    raw: jsonb("raw").notNull(),
    syncedAt: syncedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.night] })],
);

export const hrv = pgTable(
  "hrv",
  {
    userId: userId(),
    day: date("day").notNull(),
    lastNightAvg: integer("last_night_avg"),
    lastNight5MinHigh: integer("last_night_5min_high"),
    weeklyAvg: integer("weekly_avg"),
    baselineLow: integer("baseline_low"),
    baselineHigh: integer("baseline_high"),
    status: text("status"),
    raw: jsonb("raw").notNull(),
    syncedAt: syncedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

export const vo2max = pgTable(
  "vo2max",
  {
    userId: userId(),
    day: date("day").notNull(),
    generic: real("generic"),
    cycling: real("cycling"),
    raw: jsonb("raw").notNull(),
    syncedAt: syncedAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

export const hrZones = pgTable("hr_zones", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  zones: jsonb("zones").notNull(),
  syncedAt: syncedAt(),
});

// ─── Sync bookkeeping ────────────────────────────────────────────────────────

export const syncDataTypes = ["activities", "daily_summaries", "sleep", "hrv", "vo2max", "hr_zones"] as const;
export type SyncDataType = (typeof syncDataTypes)[number];

export type SyncChunk = { type: SyncDataType; from: string; to: string };

export const syncRunKinds = ["backfill", "delta"] as const;
export const syncRunStatuses = ["running", "done", "failed"] as const;

/**
 * One sync (backfill or delta). The full chunk plan is stored up front; `chunksDone` is the cursor.
 * Each job processes plan[chunksDone] and advances it with a conditional update, so duplicate
 * deliveries never process a chunk twice and never skip one.
 */
export const syncRun = pgTable(
  "sync_run",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userId(),
    kind: text("kind", { enum: syncRunKinds }).notNull(),
    status: text("status", { enum: syncRunStatuses }).notNull().default("running"),
    plan: jsonb("plan").$type<SyncChunk[]>().notNull(),
    chunksDone: integer("chunks_done").notNull().default(0),
    itemsSynced: integer("items_synced").notNull().default(0),
    error: text("error"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    /** Heartbeat: updated after every chunk; a running run without progress for a while is stale */
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [index("sync_run_user_started_idx").on(t.userId, t.startedAt)],
);

/** How far each data type is synced, per user. Deltas start from here. */
export const syncState = pgTable(
  "sync_state",
  {
    userId: userId(),
    dataType: text("data_type", { enum: syncDataTypes }).notNull(),
    oldestDate: date("oldest_date"),
    newestDate: date("newest_date"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [primaryKey({ columns: [t.userId, t.dataType] })],
);

/** Race marks: detected from Garmin, suggested by Forza, or set by the user (the user's choice wins). */
export const activityFlag = pgTable(
  "activity_flag",
  {
    userId: userId(),
    activityId: bigint("activity_id", { mode: "number" })
      .notNull()
      .references(() => activity.id, { onDelete: "cascade" }),
    isRace: boolean("is_race").notNull(),
    setBy: text("set_by", { enum: ["garmin", "suggested", "user"] }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [primaryKey({ columns: [t.userId, t.activityId] })],
);
