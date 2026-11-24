import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { getSession } from "@/server/auth/session";
import { isGoogleEnabled } from "@/server/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

function safeNext(next: string | undefined) {
  return next?.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string }>;
}) {
  const { next, reset } = await searchParams;
  const target = safeNext(next);
  if (await getSession()) redirect(target);

  return (
    <AuthShell
      title="Sign in to Forza"
      subtitle="Your training and recovery, with a coach that reads your Garmin data."
    >
      {reset && (
        <p className="rounded-inner border border-border bg-card/80 px-4 py-3 text-[13px]">
          Password updated. Sign in with your new password.
        </p>
      )}
      <LoginForm next={target} googleEnabled={isGoogleEnabled()} />
      <div className="flex flex-col gap-1 rounded-card border border-border bg-card/70 px-4 py-3.5 text-[13px]">
        <span>New to Forza? It's invite-only.</span>
        <Link href="/join" className="text-muted hover:text-foreground">
          Have an invite code? Create your account →
        </Link>
      </div>
    </AuthShell>
  );
}
