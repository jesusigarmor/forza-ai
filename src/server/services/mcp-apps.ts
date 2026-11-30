import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../db/client";
import { oauthAccessToken, oauthClient, oauthConsent, oauthRefreshToken } from "../db/schema";

/** Apps (MCP clients such as Claude) the user approved, newest first. */
export async function listConnectedApps(userId: string) {
  return getDb()
    .select({
      clientId: oauthClient.clientId,
      name: oauthClient.name,
      connectedAt: oauthConsent.createdAt,
      scopes: oauthConsent.scopes,
    })
    .from(oauthConsent)
    .innerJoin(oauthClient, eq(oauthClient.clientId, oauthConsent.clientId))
    .where(eq(oauthConsent.userId, userId))
    .orderBy(desc(oauthConsent.createdAt));
}

/** Disconnects an app: forgets the approval and revokes every token it holds for this user. */
export async function disconnectApp(userId: string, clientId: string) {
  const db = getDb();
  await db.transaction(async (tx) => {
    await tx
      .delete(oauthAccessToken)
      .where(and(eq(oauthAccessToken.userId, userId), eq(oauthAccessToken.clientId, clientId)));
    await tx
      .delete(oauthRefreshToken)
      .where(and(eq(oauthRefreshToken.userId, userId), eq(oauthRefreshToken.clientId, clientId)));
    await tx.delete(oauthConsent).where(and(eq(oauthConsent.userId, userId), eq(oauthConsent.clientId, clientId)));
  });
}
