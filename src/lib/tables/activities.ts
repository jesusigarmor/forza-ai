/**
 * Shared, client-safe definitions for the Activities table: URL query, row shape, columns, prefs.
 * The server parses the URL with these schemas; the client renders with the same types.
 */
import { z } from "zod";
import type { SportKey } from "@/lib/format";

export const ACTIVITY_SORTS = ["date", "distance", "duration", "hr", "load"] as const;
export type ActivitySort = (typeof ACTIVITY_SORTS)[number];

export const DATE_RANGES = ["4w", "12w", "1y", "all"] as const;
export type DateRange = (typeof DATE_RANGES)[number];

export const PAGE_SIZE = 50;

const sportsParam = z
  .string()
  .optional()
  .transform((v) =>
    (v ?? "").split(",").filter((s): s is SportKey => ["run", "bike", "swim", "strength", "other"].includes(s)),
  );

/** URL search params → validated query (unknown values fall back to defaults). */
export const activityQuerySchema = z.object({
  sport: sportsParam,
  range: z.enum(DATE_RANGES).catch("12w"),
  q: z.string().trim().max(80).catch("").default(""),
  sort: z.enum(ACTIVITY_SORTS).catch("date"),
  dir: z.enum(["asc", "desc"]).catch("desc"),
  page: z.coerce.number().int().min(1).catch(1),
  selected: z.coerce.number().int().positive().optional().catch(undefined),
});
export type ActivityQuery = z.infer<typeof activityQuerySchema>;

export type ActivityRowView = {
  id: number;
  sport: SportKey;
  typeKey: string | null;
  name: string | null;
  localDate: string;
  distanceM: number | null;
  durationS: number | null;
  movingS: number | null;
  avgHr: number | null;
  trainingLoad: number | null;
  aerobicTe: number | null;
  anaerobicTe: number | null;
  elevationGainM: number | null;
  calories: number | null;
  /** Week (Monday) or month the row belongs to, for grouping */
  groupKey: string;
};

export type GroupSummary = {
  key: string;
  label: string;
  count: number;
  distanceM: number;
  durationS: number;
  load: number;
};

export const ACTIVITY_COLUMNS = [
  { key: "date", label: "Date" },
  { key: "distance", label: "Distance" },
  { key: "duration", label: "Time" },
  { key: "pace", label: "Pace / speed" },
  { key: "hr", label: "Avg HR" },
  { key: "load", label: "Load" },
  { key: "te", label: "Training effect" },
  { key: "elevation", label: "Elevation" },
  { key: "calories", label: "Calories" },
] as const;
export type ActivityColumnKey = (typeof ACTIVITY_COLUMNS)[number]["key"];

export const activityPrefsSchema = z.object({
  hidden: z.array(z.string()).catch(["elevation", "calories"]).default(["elevation", "calories"]),
  group: z.enum(["week", "month", "none"]).catch("week").default("week"),
  density: z.enum(["compact", "comfortable"]).catch("compact").default("compact"),
});
export type ActivityPrefs = z.infer<typeof activityPrefsSchema>;
