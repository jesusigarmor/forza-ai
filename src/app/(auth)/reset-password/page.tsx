import type { Metadata } from "next";
import { AuthCard, AuthShell } from "@/components/auth/auth-shell";
import { LinkButton } from "@/components/ui/button";
import { findValidResetLink } from "@/server/services/password-reset";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Reset password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const link = token ? await findValidResetLink(token) : null;

  if (!token || !link) {
    return (
      <AuthShell title="Link expired" subtitle="This reset link is invalid, already used or older than an hour.">
        <AuthCard>
          <p className="text-[13px] text-muted">Ask the Forza admin for a new reset link.</p>
          <LinkButton href="/login" variant="outline" size="lg">
            Back to sign in
          </LinkButton>
        </AuthCard>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password" subtitle="You'll be signed out on all devices.">
      <ResetForm token={token} />
    </AuthShell>
  );
}
