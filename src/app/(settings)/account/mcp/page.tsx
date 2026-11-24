import type { Metadata } from "next";
import { Card, Inner, PageHeader } from "@/components/ui/primitives";
import { formatDay } from "@/lib/format";
import { mcpResource } from "@/server/auth/auth";
import { requireUser } from "@/server/auth/session";
import { serverEnv } from "@/server/env";
import { listConnectedApps } from "@/server/services/mcp-apps";
import { DisconnectButton } from "./disconnect-button";

export const metadata: Metadata = { title: "Coach on Claude (MCP)" };

export default async function McpPage() {
  const { user } = await requireUser();
  const url = mcpResource(serverEnv().BETTER_AUTH_URL);
  const isLocal = /\/\/(localhost|127\.0\.0\.1)/.test(url);
  const apps = await listConnectedApps(user.id);

  return (
    <>
      <PageHeader trail={["Connectors", "Coach on Claude (MCP)"]} />
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-6 py-8">
        <Card className="flex flex-col gap-4 p-[22px]">
          <div className="flex flex-col gap-1">
            <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Use Forza from Claude</h1>
            <p className="text-[13px] text-muted">
              Forza is an MCP server: Claude can read your training, sleep, HRV and records through it, using your own
              Claude plan. You sign in with your Forza account and approve access once. Read-only.
            </p>
          </div>
          <Inner className="flex flex-col gap-1 px-[18px] py-3.5">
            <span className="text-xs text-muted">Server URL</span>
            <code className="text-sm break-all select-all">{url}</code>
          </Inner>
          <div className="flex flex-col gap-3 text-[13px]">
            <div className="flex flex-col gap-1">
              <span className="font-medium">Claude Code</span>
              <code className="rounded-inner bg-inner px-3 py-2 text-[13px] break-all select-all">
                claude mcp add --transport http forza {url}
              </code>
              <span className="text-muted">Then run /mcp in Claude Code and choose forza to sign in.</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-medium">Claude Desktop and claude.ai</span>
              <span className="text-muted">
                Settings → Connectors → Add custom connector, and paste the server URL.
                {isLocal && " This needs Forza running on a public https address (after deploying), not localhost."}
              </span>
            </div>
          </div>
        </Card>

        <Card className="flex flex-col gap-2 p-[22px]">
          <h2 className="text-base font-semibold">Connected apps</h2>
          {apps.length === 0 ? (
            <p className="text-[13px] text-muted">No apps connected yet.</p>
          ) : (
            apps.map((a) => (
              <div
                key={a.clientId}
                className="flex flex-wrap items-center gap-3 border-t border-border py-3 text-[13px]"
              >
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{a.name ?? "Unnamed app"}</span>
                  <span className="text-xs text-muted">
                    Connected {a.connectedAt ? formatDay(a.connectedAt.toISOString().slice(0, 10)) : ""} · read-only
                  </span>
                </div>
                <DisconnectButton clientId={a.clientId} />
              </div>
            ))
          )}
        </Card>
      </div>
    </>
  );
}
