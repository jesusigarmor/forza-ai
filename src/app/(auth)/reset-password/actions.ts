"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { resetPasswordWithLink } from "@/server/services/password-reset";

export type ResetState = { error?: string };

const schema = z
  .object({
    token: z.string().min(10),
    password: z.string().min(8, "Use at least 8 characters.").max(128),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "The passwords don't match.", path: ["confirm"] });

export async function resetPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const result = await resetPasswordWithLink(parsed.data.token, parsed.data.password);
  if (!result.ok) return { error: result.error };
  redirect("/login?reset=1");
}
