"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/session";
import { deletePlan, setPlanStatus } from "@/server/services/plans";

export async function setPlanStatusAction(id: string, status: "active" | "archived") {
  const { user } = await requireUser();
  await setPlanStatus(user.id, id, status);
  revalidatePath("/plans", "layout");
}

export async function deletePlanAction(id: string) {
  const { user } = await requireUser();
  await deletePlan(user.id, id);
  revalidatePath("/plans", "layout");
  redirect("/plans");
}
