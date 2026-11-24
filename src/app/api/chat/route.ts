import { toBaseMessages, toUIMessageStream } from "@ai-sdk/langchain";
import { createUIMessageStream, createUIMessageStreamResponse, type UIMessage } from "ai";
import { z } from "zod";
import { llmCostUsd } from "@/lib/dashboard";
import { getSession } from "@/server/auth/session";
import { buildCoachAgent } from "@/server/coach/agent";
import { getDb } from "@/server/db/client";
import { llmUsage } from "@/server/db/schema";
import { coachConfig } from "@/server/env";
import { getMonthlySpendUsd } from "@/server/services/coach-summary";
import { appendMessage, ensureConversation } from "@/server/services/conversations";
import { getAthleteProfile } from "@/server/services/users";

export const maxDuration = 120;

/** Only the latest messages go to the model; older ones stay saved for the user. */
const HISTORY = 20;

const bodySchema = z.object({
  id: z.uuid(),
  messages: z
    .array(z.object({ id: z.string(), role: z.enum(["user", "assistant", "system"]), parts: z.array(z.unknown()) }))
    .min(1),
});

type Usage = { input_tokens?: number; output_tokens?: number };

/**
 * Chat with the coach. LangGraph agent stream → AI SDK UI stream (SSE) → useChat.
 * Saves the user's message before running and the coach's reply when the stream finishes.
 */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Sign in to chat with the coach." }, { status: 401 });
  const { user } = session;

  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const conversationId = parsed.data.id;
  const messages = parsed.data.messages as UIMessage[];
  const last = messages.at(-1);
  if (last?.role !== "user") return Response.json({ error: "Nothing to answer." }, { status: 400 });

  const config = coachConfig();
  if (config.provider === "none") {
    return Response.json({ error: "The coach isn't set up yet (no Claude key or Ollama model)." }, { status: 503 });
  }
  if (config.provider === "anthropic" && user.role !== "admin") {
    if ((await getMonthlySpendUsd(user.id)) >= config.monthlyBudgetUsd) {
      return Response.json({ error: "You've used this month's coach budget. It resets on the 1st." }, { status: 402 });
    }
  }

  const firstText = last.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ");
  if (!(await ensureConversation(user.id, conversationId, firstText))) {
    return Response.json({ error: "Conversation not found." }, { status: 404 });
  }
  await appendMessage(conversationId, { id: last.id, role: "user", parts: last.parts });

  const profile = await getAthleteProfile(user.id);
  const { agent, modelName } = buildCoachAgent(user.id, user.name.split(" ")[0] ?? "there", profile?.units ?? "metric");
  const input = await toBaseMessages(messages.slice(-HISTORY));

  const stream = createUIMessageStream({
    originalMessages: messages,
    generateId: () => crypto.randomUUID(),
    execute: async ({ writer }) => {
      const graphStream = await agent.stream(
        { messages: input },
        { streamMode: ["values", "messages"], recursionLimit: 16, signal: req.signal },
      );
      writer.merge(
        toUIMessageStream<{ messages?: Array<{ usage_metadata?: Usage }> }>(graphStream as ReadableStream, {
          onFinish: async (state) => {
            // Token usage of the new model calls (everything after the input messages).
            const produced = (state?.messages ?? []).slice(input.length);
            const inputTokens = produced.reduce((s, m) => s + (m.usage_metadata?.input_tokens ?? 0), 0);
            const outputTokens = produced.reduce((s, m) => s + (m.usage_metadata?.output_tokens ?? 0), 0);
            await getDb()
              .insert(llmUsage)
              .values({
                userId: user.id,
                feature: "chat",
                conversationId,
                model: modelName,
                inputTokens,
                outputTokens,
                costUsd: modelName.startsWith("ollama/") ? 0 : llmCostUsd(modelName, inputTokens, outputTokens),
              });
          },
        }),
      );
    },
    onFinish: async ({ responseMessage }) => {
      if (responseMessage.parts.length) {
        await appendMessage(conversationId, {
          id: responseMessage.id,
          role: "assistant",
          parts: responseMessage.parts,
        });
      }
    },
    onError: (error) => {
      console.warn("[coach chat] failed:", (error as Error)?.message);
      return "The coach couldn't answer right now. Try again in a moment.";
    },
  });

  return createUIMessageStreamResponse({ stream });
}
