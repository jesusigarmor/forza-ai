import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { getDb } from "../db/client";
import { account, rateLimit, session, user, verification } from "../db/schema";
import { serverEnv } from "../env";
import { verifySigned } from "../lib/tokens";
import { attachInviteToUser, claimInvite, INVITE_COOKIE } from "../services/invites";
import { ensureAthleteProfile } from "../services/users";

const INVITE_REQUIRED = "Forza is invite-only. Enter your invite code before creating an account.";

type HookContext = { getCookie: (key: string) => string | null } | null | undefined;

/** Reads the invite id from the signed cookie set by /join. */
function inviteIdFromContext(ctx: HookContext, secret: string): string | null {
  return verifySigned(ctx?.getCookie(INVITE_COOKIE), secret);
}

function createAuth() {
  const env = serverEnv();

  return betterAuth({
    appName: "Forza",
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: { user, session, account, verification, rateLimit },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      // No email provider in v1: the invite code already proves the person was let in.
      requireEmailVerification: false,
    },
    socialProviders:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
              prompt: "select_account",
            },
          }
        : {},
    account: {
      // Same email via Google and via password = one Forza user.
      accountLinking: { enabled: true, trustedProviders: ["google"] },
    },
    // Database storage so limits hold across serverless instances.
    rateLimit: { storage: "database" },
    databaseHooks: {
      user: {
        create: {
          // Runs for every sign-up path (Google or email + password).
          before: async (data, ctx) => {
            const inviteId = inviteIdFromContext(ctx, env.BETTER_AUTH_SECRET);
            if (!inviteId) throw new APIError("FORBIDDEN", { message: INVITE_REQUIRED });
            const role = await claimInvite(inviteId);
            if (!role) {
              throw new APIError("FORBIDDEN", {
                message: "This invite code was already used, revoked or has expired.",
              });
            }
            return { data: { ...data, role } };
          },
          after: async (created, ctx) => {
            const inviteId = inviteIdFromContext(ctx, env.BETTER_AUTH_SECRET);
            if (inviteId) await attachInviteToUser(inviteId, created.id);
            await ensureAthleteProfile(created.id);
            ctx?.setCookie(INVITE_COOKIE, "", { path: "/", maxAge: 0 });
          },
        },
      },
    },
    plugins: [admin(), nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
export type Session = Auth["$Infer"]["Session"];

let instance: Auth | undefined;

/** Created on first use so builds and scripts don't need the auth environment. */
export function getAuth(): Auth {
  instance ??= createAuth();
  return instance;
}
