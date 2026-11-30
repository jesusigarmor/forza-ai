import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthCard, AuthShell } from "@/components/auth/auth-shell";
import { getAuth } from "@/server/auth/auth";
import { getSession } from "@/server/auth/session";
import { ConsentButtons } from "./consent-buttons";

export const metadata: Metadata = { title: "Allow access" };

/** What each requested scope lets the client do, in plain words. */
const SCOPE_TEXT: Record<string, string> = {
  openid: "Know it's you",
  profile: "See your name",
  email: "See your email address",
  offline_access: "Stay connected without asking you to sign in again",
};

/**
 * OAuth consent for MCP clients (Claude Code, Claude Desktop, claude.ai): Better Auth sends the user
 * here with the client and the requested scopes; approving returns them to the client.
 */
export default async function ConsentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams(
    Object.entries(params).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])),
  ).toString();
  if (!(await getSession())) redirect(`/login${query ? `?${query}` : ""}`);

  const clientId = typeof params.client_id === "string" ? params.client_id : "";
  const client = clientId
    ? await getAuth()
        .api.getOAuthClientPublic({ query: { client_id: clientId }, headers: await headers() })
        .catch(() => null)
    : null;
  const name = (client as { client_name?: string } | null)?.client_name ?? "An app";
  const scopes = (typeof params.scope === "string" ? params.scope : "").split(" ").filter(Boolean);

  return (
    <AuthShell title="be better.">
      <AuthCard>
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{name} wants to use your Forza data</h2>
          <p className="text-[13px] text-muted">
            It will read your training, sleep, HRV and records through Forza (read-only). You can disconnect it any time
            in Settings → Connectors.
          </p>
        </div>
        {scopes.length > 0 && (
          <ul className="flex flex-col gap-1.5 text-[13px]">
            {scopes.map((s) => (
              <li key={s} className="flex items-center gap-2">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-subtle" />
                {SCOPE_TEXT[s] ?? s}
              </li>
            ))}
          </ul>
        )}
        <ConsentButtons />
      </AuthCard>
    </AuthShell>
  );
}
