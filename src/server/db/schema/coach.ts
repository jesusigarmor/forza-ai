/**
 * Coach (LLM) data: every model call is logged in llm_usage (cost and the monthly budget),
 * and the dashboard summary is cached per user and range in coach_summary.
 */
import { index, integer, pgTable, primaryKey, real, serial, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

export const llmUsage = pgTable(
  "llm_usage",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** What made the call, e.g. "dashboard_summary" or "chat" */
    feature: text("feature").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull(),
    outputTokens: integer("output_tokens").notNull(),
    costUsd: real("cost_usd").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("llm_usage_user_created_idx").on(t.userId, t.createdAt)],
);

export const coachSummary = pgTable(
  "coach_summary",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Dashboard range the summary was written for (7d, 4w, …) */
    range: text("range").notNull(),
    /** Hash of the numbers sent to the model; a new hash means new data, so write a new summary */
    inputsHash: text("inputs_hash").notNull(),
    headline: text("headline").notNull(),
    body: text("body").notNull(),
    focus: text("focus").notNull(),
    model: text("model").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.range] })],
);
