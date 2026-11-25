import { z } from "zod";
import { buildActivityView } from "@/lib/activity-metrics";
import { getActivity } from "../services/activities";
import {
  dailyWellness,
  dataFreshness,
  hrvNights,
  listActivitiesForCoach,
  sleepNights,
  trainingAssessment,
  vo2maxHistory,
} from "../services/coach-data";
import { getPersonalBests, getRaces } from "../services/dashboard";
import { activitySplits, bodyBatteryDay, heartRateDay } from "../services/garmin-live";
import { getAthleteProfile } from "../services/users";
import { getLatestSyncStatus } from "../sync/engine";

/**
 * The coach's tools, defined once and exposed twice: to the in-app agent (LangGraph) and,
 * later, to MCP clients. A tool = name + description + zod schema + handler(userId, args).
 * Tools are read-only; `userId` always comes from the session, never from the model.
 */
export type ToolDef<S extends z.ZodObject = z.ZodObject> = {
  name: string;
  /** Short label for the UI while it runs, e.g. "Checking your sleep" */
  activity: string;
  description: string;
  schema: S;
  handler: (userId: string, args: z.infer<S>) => Promise<unknown>;
};

const defineTool = <S extends z.ZodObject>(t: ToolDef<S>) => t;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD");
const dateWindow = {
  from: isoDate.optional().describe("First day (YYYY-MM-DD). Defaults to a sensible recent window."),
  to: isoDate.optional().describe("Last day (YYYY-MM-DD). Defaults to today."),
};
const SPORT = z.enum(["run", "bike", "swim", "strength", "other"]);

export const TOOLS = [
  defineTool({
    name: "get_training_status",
    activity: "Reviewing your training",
    description:
      "Training status for the last N days compared with the N days before: computed status (productive, maintaining, pushing hard, overreaching, recovery lagging, lighter period, detraining) with reasons, load ratio, fitness trend, hours and sessions per sport, intensity mix, every session of the last 7 days and recovery warnings. Start here for any 'how is my training going' question.",
    schema: z.object({ days: z.number().int().min(7).max(365).default(28).describe("Period length in days") }),
    handler: (userId, { days }) => trainingAssessment(userId, days),
  }),
  defineTool({
    name: "get_activities",
    activity: "Looking at your activities",
    description:
      "List the athlete's activities (newest first) with distance, duration, pace or speed, heart rate, training load and aerobic training effect. Use for questions about specific sessions or recent volume.",
    schema: z.object({
      ...dateWindow,
      sports: z.array(SPORT).optional().describe("Only these sports"),
      limit: z.number().int().min(1).max(60).default(30),
    }),
    handler: (userId, args) => listActivitiesForCoach(userId, args),
  }),
  defineTool({
    name: "get_activity_detail",
    activity: "Opening the activity",
    description:
      "All stored metrics of one activity (by id from get_activities): effort, heart rate, power, cadence, zones.",
    schema: z.object({ activityId: z.number().int().describe("Activity id from get_activities") }),
    handler: async (userId, { activityId }) => {
      const [a, profile] = await Promise.all([getActivity(userId, activityId), getAthleteProfile(userId)]);
      if (!a) return { error: "Activity not found" };
      const view = buildActivityView(a, profile?.units ?? "metric");
      return {
        id: a.id,
        date: a.localDate,
        sport: a.sport,
        name: a.name,
        headline: view.headline,
        metrics: view.sections.map((s) => ({ section: s.title, items: s.rows.map((i) => `${i.label}: ${i.value}`) })),
        exercises: view.exercises,
        hr_zone_minutes: view.zones?.map((z) => Math.round(z / 60)) ?? null,
      };
    },
  }),
  defineTool({
    name: "get_daily_summary",
    activity: "Checking your daily data",
    description: "Daily steps, resting heart rate, average stress and Body Battery high/low per day (max ~3 months).",
    schema: z.object(dateWindow),
    handler: (userId, args) => dailyWellness(userId, args),
  }),
  defineTool({
    name: "get_sleep",
    activity: "Checking your sleep",
    description: "Sleep per night: hours asleep, sleep score (0-100), deep, REM and awake hours (max ~3 months).",
    schema: z.object(dateWindow),
    handler: (userId, args) => sleepNights(userId, args),
  }),
  defineTool({
    name: "get_hrv",
    activity: "Checking your HRV",
    description:
      "Overnight HRV per night with the personal baseline range and Garmin's status (balanced, unbalanced, low).",
    schema: z.object(dateWindow),
    handler: (userId, args) => hrvNights(userId, args),
  }),
  defineTool({
    name: "get_vo2max",
    activity: "Checking your VO2 max",
    description: "VO2 max estimates over time (running and cycling), ml/kg/min. Defaults to the last 6 months.",
    schema: z.object(dateWindow),
    handler: (userId, args) => vo2maxHistory(userId, args),
  }),
  defineTool({
    name: "get_personal_bests",
    activity: "Looking up your records",
    description:
      "Personal bests per sport (fastest 1k/5k/10k/half/marathon, power curve, longest, biggest climb…) with the top 5 attempts.",
    schema: z.object({ period: z.enum(["all", "year"]).default("all") }),
    handler: async (userId, { period }) => {
      const bests = await getPersonalBests(
        userId,
        period === "year" ? `${new Date().getUTCFullYear()}-01-01` : undefined,
      );
      return bests
        .filter((b) => b.value != null)
        .map((b) => ({
          record: b.label,
          sport: b.sport,
          unit: b.unit === "time" ? "seconds" : b.unit,
          best: b.value,
          date: b.date,
          activity: b.activityName,
          top5: b.attempts.map((a) => ({ value: a.value, date: a.date })),
        }));
    },
  }),
  defineTool({
    name: "get_races",
    activity: "Looking up your races",
    description: "Races the athlete confirmed (and suggestions to confirm) with distance class, time and PR flag.",
    schema: z.object({}),
    handler: async (userId) =>
      (await getRaces(userId)).map((r) => ({
        date: r.date,
        sport: r.sport,
        name: r.name,
        class: r.classLabel,
        duration_s: r.durationS,
        distance_m: r.distanceM,
        status: r.status,
        personal_record: r.isPr,
      })),
  }),
  defineTool({
    name: "get_heart_rate_day",
    activity: "Checking your heart rate",
    description:
      "Live from Garmin: one day's heart rate hour by hour (average and max per hour), plus resting, min and max HR and the 7-day resting average. Use to look at a specific day, e.g. a hard session or a restless night.",
    schema: z.object({ date: isoDate.describe("Day (YYYY-MM-DD)") }),
    handler: (userId, { date }) => heartRateDay(userId, date),
  }),
  defineTool({
    name: "get_body_battery_day",
    activity: "Checking your Body Battery",
    description:
      "Live from Garmin: one day's Body Battery hour by hour, how much was charged and drained, and the events that moved it (sleep, activities, stress).",
    schema: z.object({ date: isoDate.describe("Day (YYYY-MM-DD)") }),
    handler: (userId, { date }) => bodyBatteryDay(userId, date),
  }),
  defineTool({
    name: "get_activity_splits",
    activity: "Loading the splits",
    description:
      "Live from Garmin: split summaries of one activity (by id from get_activities), e.g. intervals vs recovery, with distance, duration and heart rate; plus temperature, perceived effort and feel when recorded.",
    schema: z.object({ activityId: z.number().int().describe("Activity id from get_activities") }),
    handler: (userId, { activityId }) => activitySplits(userId, activityId),
  }),
  defineTool({
    name: "get_sync_status",
    activity: "Checking your sync",
    description:
      "When Garmin data was last synced and the newest stored day per data type. Use when data looks stale or missing.",
    schema: z.object({}),
    handler: async (userId) => ({
      last_sync: await getLatestSyncStatus(userId),
      newest_data: await dataFreshness(userId),
    }),
  }),
] as const;

export type ToolName = (typeof TOOLS)[number]["name"];
export const TOOL_ACTIVITY: Record<string, string> = Object.fromEntries(TOOLS.map((t) => [t.name, t.activity]));
