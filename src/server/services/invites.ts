import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "../db/client";
import { inviteCode, type UserRole, user } from "../db/schema";
import { generateInviteCode, normalizeInviteCode, sha256 } from "../lib/tokens";

const INVITE_TTL_DAYS = 7;

export const INVITE_COOKIE = "forza_invite";
/** How long a redeemed code stays attached to the browser while the person signs up. */
export const INVITE_COOKIE_MAX_AGE_S = 30 * 60;

/** Creates a code and returns it in clear text. It's never shown again. */
export async function createInviteCode(input: { label?: string | null; role?: UserRole; createdBy?: string | null }) {
  const code = generateInviteCode();
  const [row] = await getDb()
    .insert(inviteCode)
    .values({
      codeHash: sha256(code),
      label: input.label?.trim() || null,
      role: input.role ?? "user",
      createdBy: input.createdBy ?? null,
      expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000),
    })
    .returning();
  if (!row) throw new Error("Failed to create invite code");
  return { code, invite: row };
}

const redeemable = () =>
  and(isNull(inviteCode.usedAt), isNull(inviteCode.revokedAt), gt(inviteCode.expiresAt, new Date()));

/** Returns the invite if the code can still be used, otherwise null. */
export async function findRedeemableInvite(rawCode: string) {
  const codeHash = sha256(normalizeInviteCode(rawCode));
  const [row] = await getDb()
    .select()
    .from(inviteCode)
    .where(and(eq(inviteCode.codeHash, codeHash), redeemable()))
    .limit(1);
  return row ?? null;
}

export async function getRedeemableInviteById(id: string) {
  const [row] = await getDb()
    .select()
    .from(inviteCode)
    .where(and(eq(inviteCode.id, id), redeemable()))
    .limit(1);
  return row ?? null;
}

/**
 * Atomically marks a code as used and returns its role. Returns null if it was
 * already used, revoked or expired, so a code can never create two accounts.
 */
export async function claimInvite(id: string): Promise<UserRole | null> {
  const [row] = await getDb()
    .update(inviteCode)
    .set({ usedAt: new Date() })
    .where(and(eq(inviteCode.id, id), redeemable()))
    .returning({ role: inviteCode.role });
  return row?.role ?? null;
}

export async function attachInviteToUser(id: string, userId: string) {
  await getDb().update(inviteCode).set({ usedBy: userId }).where(eq(inviteCode.id, id));
}

export async function revokeInviteCode(id: string) {
  await getDb()
    .update(inviteCode)
    .set({ revokedAt: new Date() })
    .where(and(eq(inviteCode.id, id), isNull(inviteCode.usedAt)));
}

export type InviteStatus = "pending" | "used" | "revoked" | "expired";

export async function listInviteCodes() {
  const rows = await getDb()
    .select({
      id: inviteCode.id,
      label: inviteCode.label,
      role: inviteCode.role,
      expiresAt: inviteCode.expiresAt,
      usedAt: inviteCode.usedAt,
      revokedAt: inviteCode.revokedAt,
      createdAt: inviteCode.createdAt,
      usedByName: user.name,
      usedByEmail: user.email,
    })
    .from(inviteCode)
    .leftJoin(user, eq(inviteCode.usedBy, user.id))
    .orderBy(desc(inviteCode.createdAt))
    .limit(100);

  const now = Date.now();
  return rows.map((row) => {
    const status: InviteStatus = row.usedAt
      ? "used"
      : row.revokedAt
        ? "revoked"
        : row.expiresAt.getTime() < now
          ? "expired"
          : "pending";
    return { ...row, status };
  });
}
