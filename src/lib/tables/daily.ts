/**
 * Shared, client-safe definitions for the day-based tables (daily summary, sleep, HRV & VO2 max).
 * Same URL conventions as the Activities table.
 */
import { z } from "zod";
import { DATE_RANGES } from "./activities";

export const DAILY_TABLES = ["daily", "sleep", "hrv"] as const;
export type DailyTableKey = (typeof DAILY_TABLES)[number];

export const dailyQuerySchema = z.object({
  range: z.enum(DATE_RANGES).catch("12w"),
  sort: z.string().max(40).catch("day"),
  dir: z.enum(["asc", "desc"]).catch("desc"),
  page: z.coerce.number().int().min(1).catch(1),
});
export type DailyQuery = z.infer<typeof dailyQuerySchema>;

export type DailyRow = { day: string; groupKey: string } & Record<string, number | string | null>;

export type DailyGroup = { key: string; label: string; count: number; averages: Record<string, number | null> };

export const dailyPrefsSchema = z.object({
  /** undefined = never customized (use each column's default visibility) */
  hidden: z.array(z.string()).optional().catch(undefined),
  group: z.enum(["week", "month", "none"]).catch("week").default("week"),
  density: z.enum(["compact", "comfortable"]).catch("compact").default("compact"),
});
export type DailyPrefs = z.infer<typeof dailyPrefsSchema>;
