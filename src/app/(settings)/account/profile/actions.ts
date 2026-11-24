"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { getAuth } from "@/server/auth/auth";
import { requireUser } from "@/server/auth/session";
import { unitSystems } from "@/server/db/schema";
import { updateAthleteProfile } from "@/server/services/users";

export type ProfileState = { error?: string; saved?: boolean };

const optionalNumber = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().min(min).max(max).optional());

const schema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  units: z.enum(unitSystems),
  birthYear: optionalNumber(1920, new Date().getFullYear()),
  weightKg: optionalNumber(20, 250),
  heightCm: optionalNumber(100, 250),
});

export async function updateProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const { user } = await requireUser();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const { name, ...athlete } = parsed.data;
  await getAuth().api.updateUser({ headers: await headers(), body: { name } });
  await updateAthleteProfile(user.id, athlete);
  revalidatePath("/", "layout");
  return { saved: true };
}
