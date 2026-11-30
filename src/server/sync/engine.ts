/**
 * Sync engine: runs a stored plan one chunk at a time.
 * Every function here is safe to call more than once for the same chunk (upserts + a conditional
 * cursor update), which is what makes QStash's at-least-once delivery and retries safe.
 */
import { and, desc, eq, getTableColumns, gt, inArray, lt, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { GarminApiError, garminGet } from "../connectors/garmin/client";
import { toActivityRow, toDailySummaryRow, toHrvRow, toSleepRow, toVo2maxRow } from "../connectors/garmin/mappers";
import { getDb } from "../db/client";
import {
  activity,
  connection,
  dailySummary,
  hrv,
  hrZones,
  type SyncChunk,
  type SyncDataType,
  sleep,
  syncRun,
  syncState,
  vo2max,
} from "../db/schema";
import { getGarminAccessToken } from "../services/garmin-connection";
import { addDays, chunkLabel, planBackfill, planDelta, todayUtc } from "./plan";

const PAGE_SIZE = 100;
/** A running sync without progress for this long is considered dead (e.g. the server restarted). */
const STALE_AFTER_MS = 10 * 60 * 1000;
const RATE_LIMIT_DELAY_S = 60;

const notNull = <T>(v: T | null): v is T => v !== null;

// ─── Fetch + store one chunk ─────────────────────────────────────────────────

async function storeChunk(token: string, userId: string, chunk: SyncChunk): Promise<number> {
  const db = getDb();
  const range = { startDate: chunk.from, endDate: chunk.to };

  switch (chunk.type) {
    case "activities": {
      let stored = 0;
      for (let start = 0; ; start += PAGE_SIZE) {
        const page =
          (await garminGet(token, "/activitylist-service/activities/search/activities", {
            query: { ...range, start, limit: PAGE_SIZE, sortOrder: "desc" },
          })) ?? [];
        const rows = page.map((a) => toActivityRow(a, userId)).filter(notNull);
        if (rows.length) {
          await db
            .insert(activity)
            .values(rows)
            .onConflictDoUpdate({ target: activity.id, set: excluded(activity, rows) });
        }
        stored += rows.length;
        if (page.length < PAGE_SIZE) return stored;
      }
    }
    case "daily_summaries": {
      const res = await garminGet(token, "/usersummary-service/v2/dailysummaries", { query: range });
      const rows = (res?.data ?? []).map((d) => toDailySummaryRow(d, userId)).filter(notNull);
      if (rows.length) {
        await db
          .insert(dailySummary)
          .values(rows)
          .onConflictDoUpdate({ target: [dailySummary.userId, dailySummary.day], set: excluded(dailySummary, rows) });
      }
      return rows.length;
    }
    case "sleep": {
      const res = await garminGet(token, "/sleep-service/sleep/dailySleepSummariesByDate", { query: range });
      const rows = (res ?? []).map((s) => toSleepRow(s, userId)).filter(notNull);
      if (rows.length) {
        await db
          .insert(sleep)
          .values(rows)
          .onConflictDoUpdate({ target: [sleep.userId, sleep.night], set: excluded(sleep, rows) });
      }
      return rows.length;
    }
    case "hrv": {
      const res = await garminGet(token, "/hrv-service/hrv/daily/{fromDate}/{toDate}", {
        path: { fromDate: chunk.from, toDate: chunk.to },
      });
      const rows = (res?.hrvSummaries ?? []).map((h) => toHrvRow(h, userId)).filter(notNull);
      if (rows.length) {
        await db
          .insert(hrv)
          .values(rows)
          .onConflictDoUpdate({ target: [hrv.userId, hrv.day], set: excluded(hrv, rows) });
      }
      return rows.length;
    }
    case "vo2max": {
      const res = await garminGet(token, "/metrics-service/metrics/maxmet/daily/{startDate}/{endDate}", {
        path: { startDate: chunk.from, endDate: chunk.to },
      });
      const rows = (res ?? []).map((v) => toVo2maxRow(v, userId)).filter(notNull);
      if (rows.length) {
        await db
          .insert(vo2max)
          .values(rows)
          .onConflictDoUpdate({ target: [vo2max.userId, vo2max.day], set: excluded(vo2max, rows) });
      }
      return rows.length;
    }
    case "hr_zones": {
      const zones = await garminGet(token, "/biometric-service/heartRateZones/v2");
      if (!zones) return 0;
      await db
        .insert(hrZones)
        .values({ userId, zones })
        .onConflictDoUpdate({ target: hrZones.userId, set: { zones, syncedAt: new Date() } });
      return 1;
    }
  }
}

/** `SET col = EXCLUDED.col` for every column present in the rows (an upsert that overwrites). */
function excluded(table: PgTable, rows: Record<string, unknown>[]) {
  const columns = getTableColumns(table);
  const sample = rows[0] ?? {};
  const set: Record<string, unknown> = { syncedAt: new Date() };
  for (const key of Object.keys(sample)) {
    const column = columns[key];
    if (column) set[key] = sql.raw(`excluded."${column.name}"`);
  }
  return set;
}

// ─── Runs ────────────────────────────────────────────────────────────────────

export type StartResult = { runId: string; alreadyRunning: boolean };

async function activeRun(userId: string) {
  const db = getDb();
  // Runs that stopped making progress are marked failed so a new sync can start.
  await db
    .update(syncRun)
    .set({ status: "failed", error: "Stopped making progress", finishedAt: new Date() })
    .where(
      and(
        eq(syncRun.userId, userId),
        eq(syncRun.status, "running"),
        lt(syncRun.updatedAt, new Date(Date.now() - STALE_AFTER_MS)),
      ),
    );
  const [run] = await db
    .select({ id: syncRun.id })
    .from(syncRun)
    .where(and(eq(syncRun.userId, userId), eq(syncRun.status, "running")))
    .limit(1);
  return run ?? null;
}

async function createRun(userId: string, kind: "backfill" | "delta", plan: SyncChunk[]): Promise<StartResult> {
  const existing = await activeRun(userId);
  if (existing) return { runId: existing.id, alreadyRunning: true };
  const [run] = await getDb().insert(syncRun).values({ userId, kind, plan }).returning({ id: syncRun.id });
  if (!run) throw new Error("Failed to create sync run");
  return { runId: run.id, alreadyRunning: false };
}

/**
 * The Sync button: a delta from where each data type left off.
 * If nothing was ever synced, it's the first backfill instead.
 */
export async function startSync(userId: string): Promise<StartResult> {
  const states = await getDb()
    .select({ type: syncState.dataType, newest: syncState.newestDate })
    .from(syncState)
    .where(eq(syncState.userId, userId));
  if (!states.length) return startBackfill(userId);
  const newestByType = Object.fromEntries(states.map((s) => [s.type, s.newest]));
  return createRun(userId, "delta", planDelta(newestByType, todayUtc()));
}

/** Backfill from today back to the user's chosen history depth, skipping what's already synced. */
export async function startBackfill(userId: string): Promise<StartResult> {
  const db = getDb();
  const [conn] = await db
    .select({ historyDays: connection.historyDays })
    .from(connection)
    .where(and(eq(connection.userId, userId), eq(connection.provider, "garmin")))
    .limit(1);
  if (!conn) throw new Error("Garmin isn't connected");

  const today = todayUtc();
  const from = addDays(today, -(conn.historyDays - 1));
  const [oldest] = await db
    .select({ oldest: sql<string | null>`min(${syncState.oldestDate})` })
    .from(syncState)
    .where(and(eq(syncState.userId, userId), inArray(syncState.dataType, ["activities", "daily_summaries"])));
  // Already have recent history? Only fetch the older part that's missing.
  const to = oldest?.oldest ? addDays(oldest.oldest, -1) : today;
  if (to < from) return startSync(userId);
  return createRun(userId, "backfill", planBackfill(from, to));
}

export type ChunkOutcome =
  | { kind: "next"; index: number }
  | { kind: "retry"; index: number; delayS: number }
  | { kind: "done" }
  | { kind: "failed"; error: string }
  | { kind: "skipped" };

export async function failRun(runId: string, error: string) {
  await getDb()
    .update(syncRun)
    .set({ status: "failed", error, finishedAt: new Date() })
    .where(and(eq(syncRun.id, runId), eq(syncRun.status, "running")));
}

async function recordProgress(userId: string, type: SyncDataType, from: string, to: string) {
  await getDb()
    .insert(syncState)
    .values({ userId, dataType: type, oldestDate: from, newestDate: to })
    .onConflictDoUpdate({
      target: [syncState.userId, syncState.dataType],
      set: {
        oldestDate: sql`least(${syncState.oldestDate}, ${from}::date)`,
        newestDate: sql`greatest(${syncState.newestDate}, ${to}::date)`,
        updatedAt: new Date(),
      },
    });
}

/**
 * Processes plan[index] of a run. Returns what should happen next; throws on unexpected errors
 * so the caller (QStash) retries with backoff.
 */
export async function processChunk(runId: string, index: number): Promise<ChunkOutcome> {
  const db = getDb();
  const [run] = await db.select().from(syncRun).where(eq(syncRun.id, runId)).limit(1);
  if (run?.status !== "running" || index !== run.chunksDone) return { kind: "skipped" };
  const chunk = run.plan[index];
  if (!chunk) return { kind: "skipped" };

  let stored: number;
  try {
    const token = await getGarminAccessToken(run.userId);
    stored = await storeChunk(token, run.userId, chunk);
  } catch (error) {
    if (error instanceof GarminApiError && error.isRateLimited) {
      return { kind: "retry", index, delayS: RATE_LIMIT_DELAY_S };
    }
    if (error instanceof GarminApiError && error.isAuthError && error.step === "token") {
      const message = "Garmin rejected the API key. Paste a new one in Connectors.";
      await failRun(runId, message);
      return { kind: "failed", error: message };
    }
    throw error;
  }

  if (chunk.type !== "hr_zones") await recordProgress(run.userId, chunk.type, chunk.from, chunk.to);

  // Advance the cursor only if nobody else processed this chunk meanwhile.
  const [advanced] = await db
    .update(syncRun)
    .set({ chunksDone: index + 1, itemsSynced: sql`${syncRun.itemsSynced} + ${stored}` })
    .where(and(eq(syncRun.id, runId), eq(syncRun.chunksDone, index), eq(syncRun.status, "running")))
    .returning({ chunksDone: syncRun.chunksDone });
  if (!advanced) return { kind: "skipped" };

  if (advanced.chunksDone < run.plan.length) return { kind: "next", index: advanced.chunksDone };

  const now = new Date();
  await db.update(syncRun).set({ status: "done", finishedAt: now }).where(eq(syncRun.id, runId));
  await db
    .update(connection)
    .set({ lastSyncAt: now, error: null })
    .where(and(eq(connection.userId, run.userId), eq(connection.provider, "garmin")));
  return { kind: "done" };
}

// ─── Status ──────────────────────────────────────────────────────────────────

export type SyncStatus = {
  runId: string;
  kind: "backfill" | "delta";
  status: "running" | "done" | "failed";
  done: number;
  total: number;
  current: string | null;
  itemsSynced: number;
  error: string | null;
  finishedAt: string | null;
};

export async function getLatestSyncStatus(userId: string): Promise<SyncStatus | null> {
  const [run] = await getDb()
    .select()
    .from(syncRun)
    .where(eq(syncRun.userId, userId))
    .orderBy(desc(syncRun.startedAt))
    .limit(1);
  if (!run) return null;
  const current = run.status === "running" ? run.plan[run.chunksDone] : undefined;
  return {
    runId: run.id,
    kind: run.kind,
    status: run.status,
    done: run.chunksDone,
    total: run.plan.length,
    current: current ? chunkLabel(current) : null,
    itemsSynced: run.itemsSynced,
    error: run.error,
    finishedAt: run.finishedAt?.toISOString() ?? null,
  };
}

export async function getRunningProgress(userId: string): Promise<number | null> {
  const [run] = await getDb()
    .select({ done: syncRun.chunksDone, plan: syncRun.plan })
    .from(syncRun)
    .where(
      and(
        eq(syncRun.userId, userId),
        eq(syncRun.status, "running"),
        gt(syncRun.updatedAt, new Date(Date.now() - STALE_AFTER_MS)),
      ),
    )
    .limit(1);
  return run ? Math.round((run.done / Math.max(run.plan.length, 1)) * 100) : null;
}

export async function getImportedCounts(userId: string) {
  const db = getDb();
  const [[activities], [days]] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(activity).where(eq(activity.userId, userId)),
    db.select({ n: sql<number>`count(*)::int` }).from(dailySummary).where(eq(dailySummary.userId, userId)),
  ]);
  return { activities: activities?.n ?? 0, days: days?.n ?? 0 };
}

/** Deletes everything imported from Garmin for a user (disconnect → "delete my data"). */
export async function deleteSyncedData(userId: string) {
  const db = getDb();
  await Promise.all([
    db.delete(activity).where(eq(activity.userId, userId)),
    db.delete(dailySummary).where(eq(dailySummary.userId, userId)),
    db.delete(sleep).where(eq(sleep.userId, userId)),
    db.delete(hrv).where(eq(hrv.userId, userId)),
    db.delete(vo2max).where(eq(vo2max.userId, userId)),
    db.delete(hrZones).where(eq(hrZones.userId, userId)),
    db.delete(syncState).where(eq(syncState.userId, userId)),
    db.delete(syncRun).where(eq(syncRun.userId, userId)),
  ]);
}

export async function getSyncHistory(userId: string, page: number, pageSize = 50) {
  const db = getDb();
  const [runs, [total]] = await Promise.all([
    db
      .select({
        id: syncRun.id,
        kind: syncRun.kind,
        status: syncRun.status,
        plan: syncRun.plan,
        chunksDone: syncRun.chunksDone,
        itemsSynced: syncRun.itemsSynced,
        error: syncRun.error,
        startedAt: syncRun.startedAt,
        finishedAt: syncRun.finishedAt,
      })
      .from(syncRun)
      .where(eq(syncRun.userId, userId))
      .orderBy(desc(syncRun.startedAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ n: sql<number>`count(*)::int` }).from(syncRun).where(eq(syncRun.userId, userId)),
  ]);
  return {
    total: total?.n ?? 0,
    runs: runs.map(({ plan, ...run }) => {
      const dates = plan
        .filter((c) => c.type !== "hr_zones")
        .flatMap((c) => [c.from, c.to])
        .sort();
      return { ...run, chunks: plan.length, from: dates[0] ?? null, to: dates.at(-1) ?? null };
    }),
  };
}
