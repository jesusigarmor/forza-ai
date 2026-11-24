import { getAuth } from "@/server/auth/auth";

/**
 * RFC 9728 protected-resource metadata for /api/mcp at the root path clients probe
 * (/.well-known/oauth-protected-resource/api/mcp). The MCP plugin answers it from Better Auth's
 * request hook, which matches on the full path, so the request is passed through unchanged.
 */
export function GET(request: Request) {
  return getAuth().handler(new Request(request.url, { method: "GET", headers: request.headers }));
}
