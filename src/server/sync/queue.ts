/**
 * Where sync chunks run.
 * - QStash configured (QSTASH_TOKEN): each chunk is a message QStash delivers to /api/jobs/sync,
 *   with retries and backoff. Required in production (Vercel functions are short-lived).
 * - Not configured (local development): chunks run in-process in the background with the same
 *   retry rules, so you can develop without the QStash dev server.
 */
import { Client } from "@upstash/qstash";
import { type ChunkOutcome, failRun, processChunk } from "./engine";

export const MAX_RETRIES = 3;

export function isQStashConfigured() {
  return Boolean(process.env.QSTASH_TOKEN);
}

function appUrl() {
  const url = process.env.NEXT_PUBLIC_APP_URL ?? process.env.BETTER_AUTH_URL;
  if (!url) throw new Error("Set NEXT_PUBLIC_APP_URL so QStash knows where to deliver jobs");
  return url.replace(/\/$/, "");
}

let client: Client | undefined;
function qstash() {
  client ??= new Client({ token: process.env.QSTASH_TOKEN ?? "", baseUrl: process.env.QSTASH_URL });
  return client;
}

export async function enqueueSyncChunk(runId: string, index: number, delayS = 0) {
  if (isQStashConfigured()) {
    await qstash().publishJSON({
      url: `${appUrl()}/api/jobs/sync`,
      body: { runId, index },
      delay: delayS,
      retries: MAX_RETRIES,
    });
    return;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("QStash isn't configured (QSTASH_TOKEN). Background sync needs it in production.");
  }
  void runInline(runId, index, delayS);
}

/** Acts on a chunk's outcome: queue the next chunk, or retry later after a rate limit. */
export async function continueAfter(runId: string, outcome: ChunkOutcome) {
  if (outcome.kind === "next") await enqueueSyncChunk(runId, outcome.index);
  if (outcome.kind === "retry") await enqueueSyncChunk(runId, outcome.index, outcome.delayS);
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Local-development runner with the same behavior QStash gives us: retries with backoff. */
async function runInline(runId: string, index: number, delayS: number) {
  if (delayS) await wait(delayS * 1000);
  for (let attempt = 0; ; attempt++) {
    try {
      const outcome = await processChunk(runId, index);
      if (outcome.kind === "next") return runInline(runId, outcome.index, 0);
      if (outcome.kind === "retry") return runInline(runId, outcome.index, outcome.delayS);
      return;
    } catch (error) {
      if (attempt >= MAX_RETRIES) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[sync] run ${runId} chunk ${index} failed:`, message);
        await failRun(runId, `Sync failed: ${message}`);
        return;
      }
      await wait(2 ** attempt * 2000);
    }
  }
}
