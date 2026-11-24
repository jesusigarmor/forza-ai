import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { getSession } from "@/server/auth/session";
import { isGoogleEnabled, serverEnv } from "@/server/env";
import { verifySigned } from "@/server/lib/tokens";
import { getRedeemableInviteById, INVITE_COOKIE } from "@/server/services/invites";
import { clearInviteCode } from "./actions";
import { CodeForm } from "./code-form";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Join" };

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getSession()) redirect("/dashboard");
  const { error } = await searchParams;

  const inviteId = verifySigned((await cookies()).get(INVITE_COOKIE)?.value, serverEnv().BETTER_AUTH_SECRET);
  const invite = inviteId ? await getRedeemableInviteById(inviteId) : null;

  if (!invite) {
    return (
      <AuthShell title="Join Forza" subtitle="Forza is invite-only. Enter the code the admin sent you.">
        <CodeForm />
        <Link href="/login" className="text-[13px] text-muted hover:text-foreground">
          Already have an account? Sign in
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" subtitle="Your invite code is valid. Choose how you want to sign in.">
      {error && (
        <p
          role="alert"
          className="rounded-inner border border-border bg-card/80 px-4 py-3 text-[13px] text-danger-soft"
        >
          Couldn't create your account with Google. Try again or use email and password.
        </p>
      )}
      <SignUpForm googleEnabled={isGoogleEnabled()} />
      <form action={clearInviteCode}>
        <button type="submit" className="text-[13px] text-muted hover:text-foreground">
          Use a different invite code
        </button>
      </form>
    </AuthShell>
  );
}
