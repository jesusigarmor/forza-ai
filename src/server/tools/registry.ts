import { z } from "zod";
import { buildActivityView } from "@/lib/activity-metrics";
import { planSchema, validatePlan } from "@/lib/plans";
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
import { getPlan, listPlans } from "../services/plans";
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

/** Training status label → key (validatePlan uses keys). */
const STATUS_KEY: Record<string, string> = {
  Overreaching: "overreaching",
  "Recovery is lagging": "strained",
  "Pushing hard": "pushing",
  Productive: "productive",
  Maintaining: "maintaining",
  "Lighter period": "recovering",
  Detraining: "detraining",
};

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
    name: "propose_plan",
    activity: "Drafting your plan",
    description:
      'Propose a workout or a training plan to the athlete. The input IS the whole plan, with every session as its own item in one call (each item is a workout with its sport, name and date or day_label): one item for a single session, several for a routine or a multi-week block (date each item YYYY-MM-DD, or use day_label like "Day A" for templates done any week). Sports: run and bike use steps (warmup/steady/interval/recovery/cooldown with duration_min or distance_km and a target like "Z2", "Z4", "5:10/km"); swim uses sets (reps × distance_m, stroke, rest_s, target); strength uses exercises (sets, reps, weight, rest_s, muscle_group); rest days use sport "rest". The plan is checked against coaching rules (no hard sessions back to back, 48 h between the same muscle groups, weekly volume within 130% of the usual week, easy days when recovery is low). If it returns needs_changes, fix every issue and call it again. When it returns ok, the athlete sees the plan as a card with a Save button: don\'t repeat the whole plan in text, just summarise and ask if they want changes.',
    schema: planSchema,
    handler: async (userId, p) => {
      const assessment = await trainingAssessment(userId, 28);
      const usual = assessment.volume_per_sport.reduce((sum, s) => sum + (s.hours_per_week.now ?? 0), 0);
      const statusKey = STATUS_KEY[assessment.training_status.status] ?? undefined;
      const issues = validatePlan(p, {
        today: new Date().toISOString().slice(0, 10),
        usualWeeklyHours: usual > 0 ? usual : null,
        status: statusKey,
      });
      return issues.length
        ? { status: "needs_changes", issues }
        : {
            status: "ok",
            // Echo what was proposed so the model can check nothing it meant to include is missing.
            sessions: p.items.map((i) => `${i.date ?? i.day_label ?? "any day"}: ${i.sport} · ${i.name}`),
            next: "Check this list against what you told or will tell the athlete. If any session is missing, call propose_plan again with the complete plan (all items in one call). Otherwise it is shown as a card with a Save button.",
          };
    },
  }),
  defineTool({
    name: "list_plans",
    activity: "Looking at your plans",
    description: "The athlete's saved plans (active by default): id, name, goal, number of sessions, dates and sports.",
    schema: z.object({ status: z.enum(["active", "archived"]).default("active") }),
    handler: async (userId, { status }) =>
      (await listPlans(userId, status)).map((p) => ({
        id: p.id,
        name: p.name,
        goal: p.goal,
        sessions: p.items,
        first_date: p.firstDate,
        last_date: p.lastDate,
        sports: p.sports,
      })),
  }),
  defineTool({
    name: "get_plan",
    activity: "Opening your plan",
    description:
      "One saved plan with every session (date or day label, status, full workout). Use before changing a plan; propose the changed version with propose_plan (saved as a new plan).",
    schema: z.object({ planId: z.uuid().describe("Plan id from list_plans") }),
    handler: async (userId, { planId }) => (await getPlan(userId, planId)) ?? { error: "Plan not found" },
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
