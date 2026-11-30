"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { serverEnv } from "@/server/env";
import { sign } from "@/server/lib/tokens";
import { findRedeemableInvite, INVITE_COOKIE, INVITE_COOKIE_MAX_AGE_S } from "@/server/services/invites";

export type RedeemState = { error?: string };

const codeSchema = z.string().trim().min(6, "Enter the code you received.").max(40);

export async function redeemInviteCode(_prev: RedeemState, formData: FormData): Promise<RedeemState> {
  const parsed = codeSchema.safeParse(formData.get("code"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const invite = await findRedeemableInvite(parsed.data);
  if (!invite) return { error: "That code isn't valid. It may be mistyped, already used or expired." };

  (await cookies()).set(INVITE_COOKIE, sign(invite.id, serverEnv().BETTER_AUTH_SECRET), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax", // sent on the redirect back from Google
    path: "/",
    maxAge: INVITE_COOKIE_MAX_AGE_S,
  });
  redirect("/join");
}

export async function clearInviteCode() {
  (await cookies()).delete(INVITE_COOKIE);
  redirect("/join");
}
