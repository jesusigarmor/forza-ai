"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth/session";
import { disconnectApp } from "@/server/services/mcp-apps";

export async function disconnectAppAction(clientId: string) {
  const { user } = await requireUser();
  await disconnectApp(user.id, clientId);
  revalidatePath("/account/mcp");
}
