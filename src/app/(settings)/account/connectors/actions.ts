"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { connection } from "@/server/db/schema";
import { connectGarmin, disconnectGarmin } from "@/server/services/garmin-connection";
import { deleteSyncedData, type StartResult, startBackfill, startSync } from "@/server/sync/engine";
import { enqueueSyncChunk } from "@/server/sync/queue";

export type ConnectState = { error?: string; connected?: boolean };

async function launch(start: Promise<StartResult>) {
  const { runId, alreadyRunning } = await start;
  if (!alreadyRunning) await enqueueSyncChunk(runId, 0);
}

export async function connectGarminAction(_prev: ConnectState, formData: FormData): Promise<ConnectState> {
  const { user } = await requireUser();
  const apiKey = z.string().trim().min(1, "Paste your Garmin API key.").max(4096).safeParse(formData.get("apiKey"));
  if (!apiKey.success) return { error: apiKey.error.issues[0]?.message };

  const result = await connectGarmin(user.id, apiKey.data);
  if (!result.ok) return { error: result.error };
  // First connection: import history right away. Replacing a key: just catch up.
  await launch(startSync(user.id));
  revalidatePath("/", "layout"); // refresh the sidebar status too
  return { connected: true };
}

export async function syncNowAction() {
  const { user } = await requireUser();
  await launch(startSync(user.id));
  revalidatePath("/", "layout");
}

const HISTORY_OPTIONS = [365, 730, 1825] as const;

export async function setHistoryDepthAction(formData: FormData) {
  const { user } = await requireUser();
  const days = Number(formData.get("historyDays"));
  if (!HISTORY_OPTIONS.includes(days as (typeof HISTORY_OPTIONS)[number])) return;
  await getDb()
    .update(connection)
    .set({ historyDays: days })
    .where(and(eq(connection.userId, user.id), eq(connection.provider, "garmin")));
  // Going further back imports only the older, missing part.
  await launch(startBackfill(user.id));
  revalidatePath("/", "layout");
}

export async function disconnectGarminAction(formData: FormData) {
  const { user } = await requireUser();
  if (formData.get("data") === "delete") await deleteSyncedData(user.id);
  await disconnectGarmin(user.id);
  revalidatePath("/", "layout");
}
