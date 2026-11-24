"use server";

import { revalidatePath } from "next/cache";
import { activityPrefsSchema } from "@/lib/tables/activities";
import { requireUser } from "@/server/auth/session";
import { saveViewPrefs } from "@/server/services/view-prefs";

export async function saveActivityPrefs(prefs: unknown) {
  const { user } = await requireUser();
  await saveViewPrefs(user.id, "activities", activityPrefsSchema.parse(prefs));
  revalidatePath("/data/activities");
}
