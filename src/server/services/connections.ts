import { desc, eq } from "drizzle-orm";
import { getDb } from "../db/client";
import { connection } from "../db/schema";
import { getRunningProgress } from "../sync/engine";

export type ConnectionTone = "success" | "warning" | "danger" | "neutral" | "info";
export type ConnectionSummary = { label: string; tone: ConnectionTone };

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function timeAgo(date: Date): string {
  const minutes = Math.round((date.getTime() - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  return relative.format(Math.round(hours / 24), "day");
}

/** One-line status of the user's data source, shown under their name in the sidebar. */
export async function getConnectionSummary(userId: string): Promise<ConnectionSummary> {
  const [row] = await getDb()
    .select({ status: connection.status, lastSyncAt: connection.lastSyncAt })
    .from(connection)
    .where(eq(connection.userId, userId))
    .orderBy(desc(connection.updatedAt))
    .limit(1);

  if (!row) return { label: "Garmin · not connected", tone: "neutral" };
  const progress = await getRunningProgress(userId);
  if (progress !== null) return { label: `Garmin · syncing ${progress}%`, tone: "info" };
  if (row.status === "expired") return { label: "Garmin · key expired", tone: "warning" };
  if (row.status === "error") return { label: "Garmin · sync error", tone: "danger" };
  return {
    label: row.lastSyncAt ? `Garmin · synced ${timeAgo(row.lastSyncAt)}` : "Garmin · first sync pending",
    tone: "success",
  };
}
