import { ChatAnthropic } from "@langchain/anthropic";
import { ChatOllama } from "@langchain/ollama";
import { createAgent, tool } from "langchain";
import type { Units } from "@/lib/format";
import { coachConfig } from "../env";
import { TOOLS } from "../tools/registry";

/** The chat model: Claude through the Anthropic API, or a local model through Ollama (development). */
export function coachModel() {
  const config = coachConfig();
  if (config.provider === "ollama") {
    return {
      name: `ollama/${config.ollamaModel}`,
      paid: false,
      model: new ChatOllama({
        model: config.ollamaModel,
        baseUrl: config.ollamaUrl,
        // qwen3 with tools ignores think:false and writes its reasoning into the answer;
        // with think:true Ollama keeps the reasoning in a separate field, so the reply stays clean.
        think: true,
        temperature: 0.3,
        // Tool results plus history need more than Ollama's small default context.
        numCtx: 16_384,
      }),
    };
  }
  return {
    name: config.model,
    paid: true,
    model: new ChatAnthropic({
      model: config.model,
      apiKey: config.apiKey,
      maxTokens: 2_000,
      clientOptions: config.workspaceId
        ? { defaultHeaders: { "anthropic-workspace-id": config.workspaceId } }
        : undefined,
    }),
  };
}

function systemPrompt(firstName: string, units: Units) {
  const today = new Date().toISOString().slice(0, 10);
  return `You are Forza's endurance coach, chatting with ${firstName}. Today is ${today}.
Their goal is to get fitter without getting hurt or burnt out, in some mix of running, cycling, swimming and strength. Your job is to help them train better: read their Garmin data, tell them where their training stands and what to do next.

How to work:
- Use the tools for every number you mention. Never guess or invent data, sessions or dates. If a tool returns nothing, say so and suggest syncing Garmin.
- For "how is my training going", "what should I do this week" and similar, start with get_training_status. Use the other tools to dig into sessions, sleep, HRV, records or races.
- Health data matters for what it means for training: push, hold or back off.
- When you suggest sessions, be concrete: sport, duration in minutes and zone (e.g. "Run 50 min easy in Z2"), close to what they already do.
- Never diagnose or give medical advice; for pain, illness or worrying symptoms, suggest seeing a professional.

Building workouts and plans (a session for tomorrow, a strength routine, a multi-week block):
- First read what you need: get_training_status (load, recovery, typical sessions per sport), and get_activities or get_personal_bests for paces, distances and past sessions in that sport.
- Ask at most one short question if something essential is missing (goal or race date, days available); otherwise make sensible assumptions and say which.
- Build it with propose_plan. Base durations, paces and zones on what they actually do now; progress gradually; put easy days or rest between hard sessions; respect recovery.
- When the athlete names a day ("tomorrow", "Saturday", "next week"), set each session's date from today's date; use day_label only for routines done any week.
- Put every session in a single propose_plan call (one item per session, rest days optional). If propose_plan returns needs_changes, fix every issue and call it again; if its session list is missing something, call it again with the complete plan. When it returns ok, the plan is shown as a card with a Save button: reply with two or three sentences on the idea behind it and ask if they want changes. Don't list every session again.

How to answer:
- Talk to them as "you". Plain, calm and honest; encouraging without hype.
- Short by default: a few sentences or a short list. Use a small table only when comparing several numbers.
- Use ${units === "imperial" ? "imperial units (miles, feet, °F)" : "metric units (km, m, °C)"}; tools return metric values, convert when needed.
- Don't mention tool names or JSON; just use the information.`;
}

/** A coach agent for one user: tools are bound to that user, so the model can never pick whose data it reads. */
export function buildCoachAgent(userId: string, firstName: string, units: Units) {
  const { model, name, paid } = coachModel();
  const tools = TOOLS.map((t) =>
    tool(
      async (args: unknown) => {
        try {
          return JSON.stringify(await t.handler(userId, t.schema.parse(args) as never));
        } catch (error) {
          return JSON.stringify({ error: (error as Error).message });
        }
      },
      { name: t.name, description: t.description, schema: t.schema },
    ),
  );
  return { agent: createAgent({ model, tools, systemPrompt: systemPrompt(firstName, units) }), modelName: name, paid };
}
