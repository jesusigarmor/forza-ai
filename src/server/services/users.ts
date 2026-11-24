import { asc, eq } from "drizzle-orm";
import { getDb } from "../db/client";
import { account, athleteProfile, user } from "../db/schema";

export async function listUsers() {
  const db = getDb();
  const [users, accounts] = await Promise.all([
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        banned: user.banned,
        createdAt: user.createdAt,
      })
      .from(user)
      .orderBy(asc(user.createdAt)),
    db.select({ userId: account.userId, providerId: account.providerId }).from(account),
  ]);
  return users.map((u) => ({
    ...u,
    loginMethods: accounts
      .filter((a) => a.userId === u.id)
      .map((a) => (a.providerId === "credential" ? "Email" : a.providerId === "google" ? "Google" : a.providerId)),
  }));
}

export async function ensureAthleteProfile(userId: string) {
  await getDb().insert(athleteProfile).values({ userId }).onConflictDoNothing();
}

export async function getAthleteProfile(userId: string) {
  const [row] = await getDb().select().from(athleteProfile).where(eq(athleteProfile.userId, userId)).limit(1);
  return row ?? null;
}

export async function updateAthleteProfile(
  userId: string,
  values: Partial<Pick<typeof athleteProfile.$inferInsert, "units" | "birthYear" | "weightKg" | "heightCm">>,
) {
  await getDb()
    .insert(athleteProfile)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: athleteProfile.userId, set: values });
}

export async function hasPasswordLogin(userId: string) {
  const accounts = await getDb()
    .select({ providerId: account.providerId })
    .from(account)
    .where(eq(account.userId, userId));
  return accounts.some((a) => a.providerId === "credential");
}
