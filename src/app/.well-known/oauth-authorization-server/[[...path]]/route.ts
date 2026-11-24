import { oauthProviderAuthServerMetadata } from "@better-auth/oauth-provider";
import { getAuth } from "@/server/auth/auth";

/** RFC 8414 discovery at the site root (Better Auth lives under /api/auth). Used by MCP clients. */
export function GET(request: Request) {
  return oauthProviderAuthServerMetadata(getAuth())(request);
}
