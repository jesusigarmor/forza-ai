"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthCard, GoogleIcon, OrDivider } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { FormError, Input, Label } from "@/components/ui/primitives";
import { authClient } from "@/lib/auth-client";

export function LoginForm({ next, googleEnabled }: { next: string; googleEnabled: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [showResetHelp, setShowResetHelp] = useState(false);

  async function signInWithGoogle() {
    setError(undefined);
    await authClient.signIn.social({
      provider: "google",
      callbackURL: next,
      // New Google users without an invite code end up here.
      errorCallbackURL: "/invite-only",
    });
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(undefined);
    const { data, error: signInError } = await authClient.signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    setPending(false);
    if (signInError) {
      setError(signInError.message ?? "Couldn't sign you in. Check your email and password.");
      return;
    }
    // During an MCP client's sign-in, Better Auth answers with a redirect back into the OAuth flow
    // and the auth client follows it; only navigate ourselves for a normal sign-in.
    if (data && "redirect" in data && data.redirect) return;
    router.push(next);
    router.refresh();
  }

  return (
    <AuthCard>
      {googleEnabled && (
        <>
          <Button size="lg" onClick={signInWithGoogle}>
            <GoogleIcon />
            Continue with Google
          </Button>
          <OrDivider />
        </>
      )}
      <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="login-password">Password</Label>
            <button
              type="button"
              onClick={() => setShowResetHelp((v) => !v)}
              className="text-xs text-muted hover:text-foreground"
            >
              Forgot password?
            </button>
          </div>
          <Input id="login-password" name="password" type="password" autoComplete="current-password" required />
        </div>
        {showResetHelp && (
          <p className="text-[13px] text-muted">
            Ask the Forza admin for a password reset link. It works once and expires after an hour.
          </p>
        )}
        <FormError>{error}</FormError>
        <Button type="submit" variant="secondary" size="lg" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </AuthCard>
  );
}
