import { and, eq, gt, isNull } from "drizzle-orm";
import { getAuth } from "../auth/auth";
import { getDb } from "../db/client";
import { account, passwordResetLink, session } from "../db/schema";
import { generateUrlToken, sha256 } from "../lib/tokens";

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

/** Admin-generated, one-time reset link (no email sending in v1). Returns the token in clear text. */
export async function createPasswordResetLink(userId: string, createdBy: string) {
  const token = generateUrlToken();
  await getDb()
    .insert(passwordResetLink)
    .values({
      userId,
      tokenHash: sha256(token),
      createdBy,
      expiresAt: new Date(Date.now() + RESET_TTL_MS),
    });
  return token;
}

export async function findValidResetLink(token: string) {
  const [row] = await getDb()
    .select()
    .from(passwordResetLink)
    .where(
      and(
        eq(passwordResetLink.tokenHash, sha256(token)),
        isNull(passwordResetLink.usedAt),
        gt(passwordResetLink.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return row ?? null;
}

/**
 * Sets a new password for the link's user and signs them out everywhere.
 * Google-only users get an email + password login added.
 */
export async function resetPasswordWithLink(token: string, newPassword: string) {
  const db = getDb();
  // Claim the link first so it can only be used once, even with two parallel requests.
  const [link] = await db
    .update(passwordResetLink)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(passwordResetLink.tokenHash, sha256(token)),
        isNull(passwordResetLink.usedAt),
        gt(passwordResetLink.expiresAt, new Date()),
      ),
    )
    .returning({ userId: passwordResetLink.userId });
  if (!link) return { ok: false as const, error: "This reset link is invalid or has expired." };

  const ctx = await getAuth().$context;
  const hash = await ctx.password.hash(newPassword);

  const [credential] = await db
    .select({ id: account.id })
    .from(account)
    .where(and(eq(account.userId, link.userId), eq(account.providerId, "credential")))
    .limit(1);

  if (credential) {
    await db.update(account).set({ password: hash }).where(eq(account.id, credential.id));
  } else {
    await ctx.internalAdapter.linkAccount({
      userId: link.userId,
      providerId: "credential",
      accountId: link.userId,
      password: hash,
    });
  }

  await db.delete(session).where(eq(session.userId, link.userId));
  return { ok: true as const };
}
