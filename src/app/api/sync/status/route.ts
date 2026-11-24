import { getSession } from "@/server/auth/session";
import { getLatestSyncStatus } from "@/server/sync/engine";

/** Polled by the Connectors page while a sync is running. */
export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json(await getLatestSyncStatus(session.user.id));
}
