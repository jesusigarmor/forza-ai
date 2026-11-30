import { and, eq } from "drizzle-orm";
import type { z } from "zod";
import { getDb } from "../db/client";
import { userViewPref } from "../db/schema";

/** Reads a table's saved display options, validated (and defaulted) with the table's schema. */
export async function getViewPrefs<S extends z.ZodType>(
  userId: string,
  tableKey: string,
  schema: S,
): Promise<z.infer<S>> {
  const [row] = await getDb()
    .select({ prefs: userViewPref.prefs })
    .from(userViewPref)
    .where(and(eq(userViewPref.userId, userId), eq(userViewPref.tableKey, tableKey)))
    .limit(1);
  return schema.parse(row?.prefs ?? {});
}

export async function saveViewPrefs(userId: string, tableKey: string, prefs: Record<string, unknown>) {
  await getDb()
    .insert(userViewPref)
    .values({ userId, tableKey, prefs })
    .onConflictDoUpdate({ target: [userViewPref.userId, userViewPref.tableKey], set: { prefs } });
}
