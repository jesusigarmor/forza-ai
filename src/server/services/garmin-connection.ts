import { and, eq } from "drizzle-orm";
import { exchangeApiKey, GarminApiError, type GarminToken, getUserSettings } from "../connectors/garmin/client";
import { getDb } from "../db/client";
import { connection } from "../db/schema";
import { serverEnv } from "../env";
import { decryptJson, encryptJson } from "../lib/crypto";

/** What we keep (encrypted) for a Garmin connection. */
type GarminCredentials = { apiKey: string; accessToken?: string; accessTokenExpiresAt?: number };

/** Renew the 24h token a few minutes before Garmin would reject it. */
const TOKEN_SAFETY_MARGIN_MS = 5 * 60 * 1000;

const isGarmin = (userId: string) => and(eq(connection.userId, userId), eq(connection.provider, "garmin"));

function seal(credentials: GarminCredentials) {
  return { ciphertext: encryptJson(credentials, serverEnv().ENCRYPTION_KEY) };
}

function friendlyError(error: unknown): string {
  if (error instanceof GarminApiError) {
    if (error.isAuthError) return "Garmin rejected this API key. Check you copied all of it, or create a new one.";
    if (error.isRateLimited) return "Garmin is rate-limiting requests right now. Try again in a few minutes.";
    const step = error.step === "token" ? "while exchanging the API key for a token" : "while reading your profile";
    return `Garmin returned an error (${error.status}) ${step}. Try again in a moment.`;
  }
  if (error instanceof Error && error.name === "TimeoutError") return "Garmin didn't answer in time. Try again.";
  return "Couldn't reach Garmin. Check your connection and try again.";
}

export type ConnectResult = { ok: true; accountName: string | null } | { ok: false; error: string };

/**
 * Validates the key right away (token exchange + one real API call) and stores it encrypted.
 * Connecting again replaces the previous key.
 */
export async function connectGarmin(userId: string, rawApiKey: string): Promise<ConnectResult> {
  const apiKey = rawApiKey.trim();
  if (apiKey.length < 10) return { ok: false, error: "That doesn't look like a Garmin API key." };

  let token: GarminToken;
  let accountName: string | null = null;
  try {
    token = await exchangeApiKey(apiKey);
    const settings = await getUserSettings(token.accessToken);
    accountName = settings.displayName ?? null;
  } catch (error) {
    return { ok: false, error: friendlyError(error) };
  }

  const credentials = seal({ apiKey, accessToken: token.accessToken, accessTokenExpiresAt: token.expiresAt });
  await getDb()
    .insert(connection)
    .values({ userId, provider: "garmin", credentials, accountName, status: "active" })
    .onConflictDoUpdate({
      target: [connection.userId, connection.provider],
      set: { credentials, accountName, status: "active", error: null },
    });
  return { ok: true, accountName };
}

/**
 * A valid access token for API calls (used by sync and live fetches).
 * Garmin has no refresh tokens: when the 24h token is close to expiring, the stored key mints a new one.
 * If Garmin rejects the key, the connection is marked "expired" so the UI asks for a new key.
 */
export async function getGarminAccessToken(userId: string): Promise<string> {
  const db = getDb();
  const [row] = await db.select().from(connection).where(isGarmin(userId)).limit(1);
  if (!row) throw new Error("Garmin isn't connected");
  if (row.status === "expired") throw new GarminApiError("The Garmin API key expired or was revoked", 401);

  const key = serverEnv().ENCRYPTION_KEY;
  const credentials = decryptJson<GarminCredentials>(row.credentials.ciphertext, key);
  if (credentials.accessToken && (credentials.accessTokenExpiresAt ?? 0) - TOKEN_SAFETY_MARGIN_MS > Date.now()) {
    return credentials.accessToken;
  }

  try {
    const token = await exchangeApiKey(credentials.apiKey);
    await db
      .update(connection)
      .set({
        credentials: seal({ ...credentials, accessToken: token.accessToken, accessTokenExpiresAt: token.expiresAt }),
      })
      .where(eq(connection.id, row.id));
    return token.accessToken;
  } catch (error) {
    if (error instanceof GarminApiError && error.isAuthError) {
      await db
        .update(connection)
        .set({ status: "expired", error: "Garmin rejected the API key. Paste a new one." })
        .where(eq(connection.id, row.id));
    }
    throw error;
  }
}

export async function getGarminConnection(userId: string) {
  const [row] = await getDb()
    .select({
      status: connection.status,
      accountName: connection.accountName,
      lastSyncAt: connection.lastSyncAt,
      error: connection.error,
      createdAt: connection.createdAt,
    })
    .from(connection)
    .where(isGarmin(userId))
    .limit(1);
  return row ?? null;
}

/**
 * Removes the connection (and its encrypted key). With deleteData, the user's imported Garmin data
 * is deleted too; the sync tables arrive with the sync step and are cleared here then.
 */
export async function disconnectGarmin(userId: string, _options: { deleteData: boolean }) {
  await getDb().delete(connection).where(isGarmin(userId));
}
