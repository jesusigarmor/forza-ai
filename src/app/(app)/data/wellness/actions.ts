"use server";

import { revalidatePath } from "next/cache";
import { DAILY_TABLES, type DailyTableKey, dailyPrefsSchema } from "@/lib/tables/daily";
import { requireUser } from "@/server/auth/session";
import { saveViewPrefs } from "@/server/services/view-prefs";

export async function saveDailyPrefs(tableKey: DailyTableKey, prefs: unknown) {
  const { user } = await requireUser();
  if (!DAILY_TABLES.includes(tableKey)) return;
  await saveViewPrefs(user.id, tableKey, dailyPrefsSchema.parse(prefs));
  revalidatePath("/data/wellness", "layout");
}
