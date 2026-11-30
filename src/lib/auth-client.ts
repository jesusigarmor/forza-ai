"use client";

import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { adminClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/** Browser-side Better Auth client. Talks to /api/auth on the current origin. */
export const authClient = createAuthClient({
  // oauthProviderClient carries an MCP client's sign-in request through login and consent.
  plugins: [adminClient(), oauthProviderClient()],
});
