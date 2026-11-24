import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { z } from "zod";
import { failRun, processChunk } from "@/server/sync/engine";
import { continueAfter, MAX_RETRIES } from "@/server/sync/queue";

const bodySchema = z.object({ runId: z.uuid(), index: z.number().int().min(0) });

/**
 * QStash delivers one sync chunk per request. Returning an error makes QStash retry with
 * backoff; after the last retry we mark the run failed and return 200 so it stops.
 */
async function handler(request: Request) {
  const { runId, index } = bodySchema.parse(await request.json());
  const retried = Number(request.headers.get("upstash-retried") ?? 0);

  try {
    const outcome = await processChunk(runId, index);
    await continueAfter(runId, outcome);
    return Response.json(outcome);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (retried >= MAX_RETRIES) {
      await failRun(runId, `Sync failed: ${message}`);
      return Response.json({ kind: "failed", error: message });
    }
    console.error(`[sync] chunk ${index} of run ${runId} failed (attempt ${retried + 1}):`, message);
    return Response.json({ error: message }, { status: 500 });
  }
}

// Created on first request so the signing keys are only needed when QStash is actually used.
let verified: ReturnType<typeof verifySignatureAppRouter> | undefined;

export async function POST(request: Request) {
  verified ??= verifySignatureAppRouter(handler);
  return verified(request);
}
