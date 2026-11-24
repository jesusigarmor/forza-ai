"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { getAuth } from "@/server/auth/auth";
import { requireAdmin } from "@/server/auth/session";
import { userRoles } from "@/server/db/schema";
import { serverEnv } from "@/server/env";
import { createInviteCode, revokeInviteCode } from "@/server/services/invites";
import { createPasswordResetLink } from "@/server/services/password-reset";

const PATH = "/admin/users";

export type CreateInviteState = { code?: string; label?: string; error?: string };

const inviteSchema = z.object({
  label: z.string().trim().max(80).optional(),
  role: z.enum(userRoles).default("user"),
});

export async function createInvite(_prev: CreateInviteState, formData: FormData): Promise<CreateInviteState> {
  const { user } = await requireAdmin();
  const parsed = inviteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const { code } = await createInviteCode({ ...parsed.data, createdBy: user.id });
  revalidatePath(PATH);
  return { code, label: parsed.data.label };
}

export async function revokeInvite(formData: FormData) {
  await requireAdmin();
  const id = z.uuid().parse(formData.get("id"));
  await revokeInviteCode(id);
  revalidatePath(PATH);
}

export async function createResetLink(userId: string): Promise<{ url: string }> {
  const { user } = await requireAdmin();
  const token = await createPasswordResetLink(z.string().min(1).parse(userId), user.id);
  return { url: `${serverEnv().BETTER_AUTH_URL}/reset-password?token=${token}` };
}

export async function setBanned(formData: FormData) {
  const { user } = await requireAdmin();
  const userId = z.string().min(1).parse(formData.get("userId"));
  if (userId === user.id) return; // never lock yourself out
  const ban = formData.get("ban") === "true";
  const api = getAuth().api;
  const requestHeaders = await headers();
  if (ban) {
    await api.banUser({ headers: requestHeaders, body: { userId, banReason: "Removed by admin" } });
  } else {
    await api.unbanUser({ headers: requestHeaders, body: { userId } });
  }
  revalidatePath(PATH);
}
