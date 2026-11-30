"use server";

import { revalidatePath } from "next/cache";
import { DASHBOARD_RANGES, type DashboardRange } from "@/lib/dashboard";
import { requireUser } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { athleteProfile } from "@/server/db/schema";
import { setRaceFlag } from "@/server/services/dashboard";

export async function saveDashboardRange(range: DashboardRange) {
  const { user } = await requireUser();
  if (!DASHBOARD_RANGES.includes(range)) return;
  await getDb()
    .insert(athleteProfile)
    .values({ userId: user.id, dashboardPrefs: { range } })
    .onConflictDoUpdate({ target: athleteProfile.userId, set: { dashboardPrefs: { range } } });
}

/** Confirm, dismiss or mark an activity as a race. */
export async function setRaceAction(activityId: number, isRace: boolean) {
  const { user } = await requireUser();
  await setRaceFlag(user.id, activityId, isRace);
  revalidatePath("/dashboard", "layout");
  revalidatePath("/data/activities", "layout");
}
