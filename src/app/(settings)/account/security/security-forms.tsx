"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Inner, Input, Label } from "@/components/ui/primitives";
import { authClient } from "@/lib/auth-client";

export function ChangePasswordForm() {
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const newPassword = String(form.get("newPassword"));
    if (newPassword !== String(form.get("confirm"))) {
      setError("The new passwords don't match.");
      return;
    }
    setPending(true);
    setError(undefined);
    setSaved(false);
    const { error: changeError } = await authClient.changePassword({
      currentPassword: String(form.get("currentPassword")),
      newPassword,
      revokeOtherSessions: true,
    });
    setPending(false);
    if (changeError) {
      setError(changeError.message ?? "Couldn't change your password.");
      return;
    }
    formElement.reset();
    setSaved(true);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Inner className="grid grid-cols-1 gap-4 p-[18px] sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="current-password">Current password</Label>
          <Input
            id="current-password"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-password">New password</Label>
          <Input
            id="new-password"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirm-password">Confirm new password</Label>
          <Input
            id="confirm-password"
            name="confirm"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </div>
      </Inner>
      <FormError>{error}</FormError>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Change password"}
        </Button>
        {saved && <span className="text-[13px] text-muted">Password changed. Other devices were signed out.</span>}
      </div>
    </form>
  );
}

export function SignOutOthersButton() {
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    await authClient.revokeOtherSessions();
    setPending(false);
    setDone(true);
  }

  return (
    <Button variant="outline" onClick={onClick} disabled={pending || done}>
      {done ? "Signed out" : pending ? "Signing out…" : "Sign out other devices"}
    </Button>
  );
}
