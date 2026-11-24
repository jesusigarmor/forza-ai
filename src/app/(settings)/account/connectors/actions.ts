"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { connectGarmin, disconnectGarmin } from "@/server/services/garmin-connection";

export type ConnectState = { error?: string; connected?: boolean };

export async function connectGarminAction(_prev: ConnectState, formData: FormData): Promise<ConnectState> {
  const { user } = await requireUser();
  const apiKey = z.string().trim().min(1, "Paste your Garmin API key.").max(4096).safeParse(formData.get("apiKey"));
  if (!apiKey.success) return { error: apiKey.error.issues[0]?.message };

  const result = await connectGarmin(user.id, apiKey.data);
  if (!result.ok) return { error: result.error };
  revalidatePath("/", "layout"); // refresh the sidebar status too
  return { connected: true };
}

export async function disconnectGarminAction(formData: FormData) {
  const { user } = await requireUser();
  await disconnectGarmin(user.id, { deleteData: formData.get("data") === "delete" });
  revalidatePath("/", "layout");
}
