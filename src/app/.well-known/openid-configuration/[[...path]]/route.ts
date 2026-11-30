import { oauthProviderOpenIdConfigMetadata } from "@better-auth/oauth-provider";
import { getAuth } from "@/server/auth/auth";

/** OpenID discovery at the site root (Better Auth lives under /api/auth). */
export function GET(request: Request) {
  return oauthProviderOpenIdConfigMetadata(getAuth())(request);
}
