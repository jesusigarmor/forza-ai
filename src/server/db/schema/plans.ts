/**
 * Plans and workouts the user saved from the coach (module 6). A single workout is saved as a plan
 * with one item, so the library has one shape. Workout structure is validated jsonb (src/lib/plans.ts).
 */
import { bigint, date, index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { Workout } from "@/lib/plans";
import { user } from "./auth";
import { conversation } from "./coach";

export const plan = pgTable(
  "plan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    goal: text("goal"),
    status: text("status", { enum: ["active", "archived"] })
      .notNull()
      .default("active"),
    /** Chat it was built in */
    conversationId: uuid("conversation_id").references(() => conversation.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("plan_user_idx").on(t.userId, t.status)],
);

export const workout = pgTable(
  "workout",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    sport: text("sport", { enum: ["run", "bike", "swim", "strength", "rest"] }).notNull(),
    name: text("name").notNull(),
    structure: jsonb("structure").$type<Workout>().notNull(),
    schemaVersion: integer("schema_version").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("workout_user_idx").on(t.userId)],
);

export const planItem = pgTable(
  "plan_item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    workoutId: uuid("workout_id")
      .notNull()
      .references(() => workout.id, { onDelete: "cascade" }),
    /** Dated items show on the calendar; undated ones are templates ("Day A") */
    scheduledDate: date("scheduled_date"),
    dayLabel: text("day_label"),
    position: integer("position").notNull(),
    status: text("status", { enum: ["planned", "done", "partial", "skipped"] })
      .notNull()
      .default("planned"),
    /** Garmin activity matched after a sync (step 6b) */
    activityId: bigint("activity_id", { mode: "number" }),
  },
  (t) => [index("plan_item_plan_idx").on(t.planId, t.position), index("plan_item_date_idx").on(t.scheduledDate)],
);
