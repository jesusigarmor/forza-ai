import { createHash } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { and, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { type DashboardRange, llmCostUsd } from "@/lib/dashboard";
import { getDb } from "../db/client";
import { coachSummary, llmUsage } from "../db/schema";
import { coachConfig } from "../env";

/** Bump when the prompt changes so cached summaries are rewritten. */
const PROMPT_VERSION = 2;

const SYSTEM = `You are Forza's endurance coach. You write the summary card at the top of an athlete's dashboard.
You receive their numbers for a period and for the period of the same length just before it, plus how they look today.
Each metric comes with "now", "before", "change" and a "verdict" (better, worse, about the same, more, less). The change and verdict are already computed: trust them and never recompute or contradict them.

Write three things:
- headline: the single most important takeaway, at most 8 words, no final period.
- summary: 2 or 3 sentences, at most 60 words. Be specific: quote the numbers that matter and how they changed. Link training and recovery when the data supports it (for example more load and worse sleep).
- focus: one concrete thing to do over the next few days, at most 15 words, starting with a verb.

Talk to the athlete as "you". Be plain, calm and honest; encouraging without hype. Never diagnose; if something looks off, suggest keeping an eye on it or easing off. Skip metrics that are null and never invent data.`;

const OutputSchema = z.object({
  headline: z.string(),
  summary: z.string(),
  focus: z.string(),
});

export type CoachInputs = Record<string, unknown>;

export type CoachSummary = {
  headline: string | null;
  body: string;
  focus: string | null;
  /** "coach" = written by the model; "numbers" = fallback sentence built from the numbers */
  source: "coach" | "numbers";
  createdAt: Date | null;
  /** Model that wrote it, e.g. "claude-haiku-5-5" or "ollama/qwen3:30b" */
  model?: string;
  /** Why the coach didn't write it (no key, budget reached, error) */
  note?: string;
};

function hashInputs(range: DashboardRange, inputs: CoachInputs, writer: string) {
  return createHash("sha256")
    .update(JSON.stringify({ v: PROMPT_VERSION, writer, range, inputs }))
    .digest("hex");
}

export async function getMonthlySpendUsd(userId: string): Promise<number> {
  const [row] = await getDb()
    .select({ total: sql<number>`coalesce(sum(${llmUsage.costUsd}), 0)::float` })
    .from(llmUsage)
    .where(and(eq(llmUsage.userId, userId), gte(llmUsage.createdAt, sql`date_trunc('month', now())`)));
  return row?.total ?? 0;
}

/**
 * The coach's summary for a dashboard range. Cached per user and range, and rewritten only
 * when the numbers change (new day or new sync). Falls back to the plain sentence when there's
 * no API key, the monthly budget is used up, or the call fails.
 */
export async function getCoachSummary(
  userId: string,
  range: DashboardRange,
  inputs: CoachInputs,
  fallback: string,
  options: { budgetExempt?: boolean } = {},
): Promise<CoachSummary> {
  const db = getDb();
  const config = coachConfig();
  const writer = config.provider === "ollama" ? `ollama/${config.ollamaModel}` : config.model;
  const hash = hashInputs(range, inputs, writer);
  const [cached] = await db
    .select()
    .from(coachSummary)
    .where(and(eq(coachSummary.userId, userId), eq(coachSummary.range, range)));

  const fromCache = (row: typeof cached, note?: string): CoachSummary | null =>
    row
      ? {
          headline: row.headline,
          body: row.body,
          focus: row.focus,
          source: "coach",
          createdAt: row.createdAt,
          model: row.model.replace(/^ollama\//, ""),
          note,
        }
      : null;
  const plain = (note: string): CoachSummary => ({
    headline: null,
    body: fallback,
    focus: null,
    source: "numbers",
    createdAt: null,
    note,
  });

  if (cached && cached.inputsHash === hash) return fromCache(cached) as CoachSummary;
  if (config.provider === "none") return plain("Set up Claude or a local Ollama model to let the coach write this.");
  const paid = config.provider === "anthropic";
  if (paid && !options.budgetExempt && (await getMonthlySpendUsd(userId)) >= config.monthlyBudgetUsd) {
    const note = "Monthly coach budget reached; showing the last summary.";
    return fromCache(cached, note) ?? plain("Monthly coach budget reached.");
  }

  try {
    const result =
      config.provider === "ollama" ? await writeWithOllama(config, inputs) : await writeWithClaude(config, inputs);
    await db.insert(llmUsage).values({
      userId,
      feature: "dashboard_summary",
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      costUsd: result.costUsd,
    });
    if (!result.output) return fromCache(cached) ?? plain("The coach couldn't write a summary this time.");
    const row = {
      userId,
      range,
      inputsHash: hash,
      headline: result.output.headline.trim(),
      body: result.output.summary.trim(),
      focus: result.output.focus.trim(),
      model: result.model,
      createdAt: new Date(),
    };
    await db
      .insert(coachSummary)
      .values(row)
      .onConflictDoUpdate({ target: [coachSummary.userId, coachSummary.range], set: row });
    return fromCache(row) as CoachSummary;
  } catch (error) {
    if (error instanceof Anthropic.APIError) {
      console.warn(`[coach] Claude summary failed (${error.status})`);
      const reason = [400, 401, 403].includes(error.status ?? 0)
        ? ` (API error ${error.status}, check the Anthropic settings)`
        : "";
      return fromCache(cached) ?? plain(`The coach is unavailable right now${reason}.`);
    }
    console.warn(`[coach] summary failed: ${(error as Error).message}`);
    const reason = config.provider === "ollama" ? ` (is Ollama running at ${config.ollamaUrl}?)` : "";
    return fromCache(cached) ?? plain(`The coach is unavailable right now${reason}.`);
  }
}

type Written = {
  output: z.infer<typeof OutputSchema> | null;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
};

async function writeWithClaude(config: ReturnType<typeof coachConfig>, inputs: CoachInputs): Promise<Written> {
  const client = new Anthropic({
    apiKey: config.apiKey,
    timeout: 20_000,
    maxRetries: 1,
    defaultHeaders: config.workspaceId ? { "anthropic-workspace-id": config.workspaceId } : undefined,
  });
  const response = await client.messages.parse({
    model: config.model,
    max_tokens: 600,
    system: SYSTEM,
    thinking: { type: "disabled" },
    output_config: { effort: "low", format: zodOutputFormat(OutputSchema) },
    messages: [{ role: "user", content: JSON.stringify(inputs) }],
  });
  const { input_tokens, output_tokens } = response.usage;
  return {
    output: response.stop_reason === "end_turn" ? response.parsed_output : null,
    model: config.model,
    inputTokens: input_tokens,
    outputTokens: output_tokens,
    costUsd: llmCostUsd(config.model, input_tokens, output_tokens),
  };
}

/** Local model through Ollama's chat API, with the same JSON schema as structured output. Free. */
async function writeWithOllama(config: ReturnType<typeof coachConfig>, inputs: CoachInputs): Promise<Written> {
  const res = await fetch(`${config.ollamaUrl}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    // The first call loads the model into memory, so allow a generous timeout.
    signal: AbortSignal.timeout(120_000),
    body: JSON.stringify({
      model: config.ollamaModel,
      stream: false,
      think: false,
      format: z.toJSONSchema(OutputSchema),
      options: { temperature: 0.3 },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: JSON.stringify(inputs) },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Ollama answered ${res.status}`);
  const data = (await res.json()) as {
    message?: { content?: string };
    prompt_eval_count?: number;
    eval_count?: number;
  };
  const parsed = OutputSchema.safeParse(JSON.parse(data.message?.content ?? "null"));
  return {
    output: parsed.success ? parsed.data : null,
    model: `ollama/${config.ollamaModel}`,
    inputTokens: data.prompt_eval_count ?? 0,
    outputTokens: data.eval_count ?? 0,
    costUsd: 0,
  };
}
