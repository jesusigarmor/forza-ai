import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler } from "mcp-handler";
import { getAuth, mcpResource } from "@/server/auth/auth";
import { serverEnv } from "@/server/env";
import { TOOLS } from "@/server/tools/registry";

export const maxDuration = 60;

/**
 * Forza as an MCP server: the same read-only tools as the in-app coach, for Claude Code, Claude
 * Desktop or claude.ai. Requests need an OAuth access token issued by Forza (see /consent); the
 * token's subject is the user, so every tool reads only that user's data.
 */
const handler = requireMcpAuth(
  getAuth(),
  (request, claims) => {
    const userId = typeof claims.sub === "string" ? claims.sub : null;
    if (!userId) return Response.json({ error: "Token has no user." }, { status: 401 });

    return createMcpHandler(
      (server) => {
        for (const t of TOOLS) {
          server.registerTool(
            t.name,
            { title: t.activity, description: t.description, inputSchema: t.schema },
            async (args: unknown) => {
              try {
                const result = await t.handler(userId, t.schema.parse(args) as never);
                return { content: [{ type: "text" as const, text: JSON.stringify(result) }] };
              } catch (error) {
                return { isError: true, content: [{ type: "text" as const, text: (error as Error).message }] };
              }
            },
          );
        }
      },
      {
        serverInfo: { name: "forza", version: "1.0.0" },
        instructions:
          "Forza reads the user's Garmin data (training load, activities, sleep, HRV, VO2 max, records). Start with get_training_status for questions about how training is going. All tools are read-only.",
      },
    )(request);
  },
  { resource: mcpResource(serverEnv().BETTER_AUTH_URL) },
);

export { handler as GET, handler as POST };
