import type { Metadata } from "next";
import { AuthCard, AuthShell } from "@/components/auth/auth-shell";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Invite only" };

export default function InviteOnlyPage() {
  return (
    <AuthShell title="Forza is invite-only" subtitle="To create an account you need an invite code from the admin.">
      <AuthCard>
        <p className="text-[13px] text-muted">
          If you already have an account, sign in. If you have a code, enter it first and then continue with Google or
          email.
        </p>
        <LinkButton href="/join" size="lg">
          Enter invite code
        </LinkButton>
        <LinkButton href="/login" variant="outline" size="lg">
          Back to sign in
        </LinkButton>
      </AuthCard>
    </AuthShell>
  );
}
