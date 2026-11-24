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
    <AuthShell title="be better.">
      {reset && (
        <p className="rounded-inner border border-border bg-card/80 px-4 py-3 text-[13px]">
          Password updated. Sign in with your new password.
        </p>
      )}
      <LoginForm next={target} googleEnabled={isGoogleEnabled()} />
      <p className="px-1 text-[13px] text-muted">
        Invite only :{" "}
        <Link href="/join" className="text-foreground underline-offset-4 hover:underline">
          Redeem code
        </Link>
      </p>
    </AuthShell>
  );
}
