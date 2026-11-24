import { mcp } from "@better-auth/mcp";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin, jwt } from "better-auth/plugins";
import { getDb } from "../db/client";
import {
  account,
  jwks,
  oauthAccessToken,
  oauthClient,
  oauthClientAssertion,
  oauthClientResource,
  oauthConsent,
  oauthRefreshToken,
  oauthResource,
  rateLimit,
  session,
  user,
  verification,
} from "../db/schema";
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

/** The MCP server URL, which is also the audience every MCP access token is bound to. */
export function mcpResource(baseUrl: string) {
  return `${baseUrl.replace(/\/$/, "")}/api/mcp`;
}

function createAuth() {
  const env = serverEnv();

  return betterAuth({
    appName: "Forza",
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user,
        session,
        account,
        verification,
        rateLimit,
        // OAuth 2.1 provider for MCP clients
        jwks,
        oauthClient,
        oauthResource,
        oauthClientResource,
        oauthRefreshToken,
        oauthAccessToken,
        oauthConsent,
        oauthClientAssertion,
      },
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
    plugins: [
      admin(),
      // MCP: Forza is an OAuth 2.1 authorization server, so Claude (Code, Desktop, claude.ai) can sign in
      // as the user and call /api/mcp. Tokens are JWTs bound to the MCP resource.
      jwt(),
      mcp({
        loginPage: "/login",
        consentPage: "/consent",
        resource: mcpResource(env.BETTER_AUTH_URL),
        // MCP clients register themselves (RFC 7591); the user still signs in and approves each one.
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        // Desktop and CLI clients (Claude Code) receive the code on a local http callback; allow http only
        // on loopback hosts, never on the network.
        allowInsecureRedirectUri: (url) => ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname),
      }),
      nextCookies(),
    ],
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
