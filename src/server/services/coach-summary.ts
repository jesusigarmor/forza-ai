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
const PROMPT_VERSION = 4;

/**
 * Training-first coach. The verdict (training_status) is computed in code; the model explains it
 * and turns it into a plan for the next days. Health data only matters for what it means for training.
 */
const SYSTEM = `You are Forza's endurance coach. The athlete trains some mix of running, cycling, swimming and strength, and their goal is to get fitter without getting hurt or burnt out. You write the card at the top of their dashboard.

You receive, for the selected period compared with the period of the same length just before it:
- training_status: the verdict, already computed from their load and recovery data, with the reasons. Explain it; never contradict it.
- load: last 7 days vs their usual week (ratio), the fitness trend from their 28-day load, and the load trend.
- volume and intensity: hours and sessions per sport, the longest session, and the share of time easy (Z1–Z2) vs hard (Z4–Z5).
- last_7_days: every session with sport, minutes, load and intensity, plus rest days.
- recovery: warnings (changes that matter) and notes (standing habits), with HRV, resting HR, sleep, stress and Body Battery. Use them only for what they mean for training: push, hold or back off.
Every metric has "now", "before", "change" and a "verdict" that are already computed. Trust them; never recompute.

What each status calls for over the next 7 days:
- Productive: keep the pattern; progress the key session by at most 10%.
- Maintaining: to improve, add one quality session (threshold Z4) or extend the longest session by about 10%; otherwise keep it.
- Pushing hard: hold the volume, keep hard sessions to 1–2, protect sleep.
- Overreaching: cut volume by a third for a few days, easy sessions only, add a rest day.
- Recovery is lagging: swap the next hard session for an easy one and protect sleep.
- Lighter period: fine for a planned easy week or taper; otherwise rebuild gradually.
- Detraining: rebuild consistency first, 3–4 easy sessions a week before adding intensity.
- Building a baseline: keep logging consistent easy sessions.

Write:
- headline: the training takeaway, at most 8 words, no final period.
- assessment: 2 or 3 sentences, at most 60 words. Say whether training is moving fitness forward, holding it or wearing the athlete down, and why, quoting the numbers that matter (load ratio, hours, intensity mix, recovery warnings).
- next_days: 2 or 3 actions for the next 7 days, each at most 15 words, starting with a verb. Every action names a sport they actually did (or rest), a duration in minutes based on their typical and longest sessions, and the zone, e.g. "Run 50 min easy in Z2" or "Ride 90 min with 3×10 min in Z4". Include rest or an easy day when the status or recovery calls for it.
- watch: one recovery signal to keep an eye on, at most 12 words, or an empty string when there's none.

Talk to the athlete as "you". Plain, calm and honest; encouraging without hype. Never diagnose or give medical advice. Never invent data or sessions; skip anything that is null.`;

const OutputSchema = z.object({
  headline: z.string(),
  assessment: z.string(),
  next_days: z.array(z.string()),
  watch: z.string(),
});

export type CoachInputs = Record<string, unknown>;

export type CoachSummary = {
  headline: string | null;
  body: string;
  nextDays: string[];
  watch: string | null;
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
  options: { budgetExempt?: boolean; status?: string } = {},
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
          nextDays: row.nextDays,
          watch: row.watch || null,
          source: "coach",
          createdAt: row.createdAt,
          model: row.model.replace(/^ollama\//, ""),
          note,
        }
      : null;
  const plain = (note: string): CoachSummary => ({
    headline: null,
    body: fallback,
    nextDays: [],
    watch: null,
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
      status: options.status ?? null,
      headline: result.output.headline.trim(),
      body: result.output.assessment.trim(),
      nextDays: result.output.next_days
        .map((d) => d.trim())
        .filter(Boolean)
        .slice(0, 3),
      watch: result.output.watch.trim() || null,
      focus: null,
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
    max_tokens: 800,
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
