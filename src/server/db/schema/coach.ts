/**
 * Coach (LLM) data: every model call is logged in llm_usage (cost and the monthly budget),
 * and the dashboard summary is cached per user and range in coach_summary.
 */
import { index, integer, jsonb, pgTable, primaryKey, real, serial, text, timestamp, uuid } from "drizzle-orm/pg-core";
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
    /** Chat calls: the conversation they belong to */
    conversationId: uuid("conversation_id"),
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
    /** Training status computed in code when the summary was written (productive, maintaining…) */
    status: text("status"),
    headline: text("headline").notNull(),
    /** The assessment: is training moving fitness forward, holding it or wearing the athlete down */
    body: text("body").notNull(),
    /** 2–3 concrete actions for the next 7 days */
    nextDays: jsonb("next_days").$type<string[]>().notNull().default([]),
    /** One recovery signal to keep an eye on (empty when none) */
    watch: text("watch"),
    /** Legacy (v1 summaries); unused */
    focus: text("focus"),
    model: text("model").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.range] })],
);

/** A chat with the coach. Owned by our tables (sidebar, paging, account deletion). */
export const conversation = pgTable(
  "conversation",
  {
    id: uuid("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("conversation_user_updated_idx").on(t.userId, t.updatedAt)],
);

/** Chat messages exactly as the UI shows them (AI SDK UIMessage: role + parts). Append-only. */
export const message = pgTable(
  "message",
  {
    id: text("id").primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversation.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    role: text("role", { enum: ["user", "assistant", "system"] }).notNull(),
    parts: jsonb("parts").$type<unknown[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("message_conversation_position_idx").on(t.conversationId, t.position)],
);
