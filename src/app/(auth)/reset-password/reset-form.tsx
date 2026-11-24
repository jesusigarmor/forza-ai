"use client";

import { useActionState } from "react";
import { AuthCard } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { FormError, Input, Label } from "@/components/ui/primitives";
import { type ResetState, resetPassword } from "./actions";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPassword, {});
  return (
    <AuthCard>
      <form action={action} className="flex flex-col gap-3.5">
        <input type="hidden" name="token" value={token} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reset-password">New password</Label>
          <Input
            id="reset-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reset-confirm">Confirm password</Label>
          <Input id="reset-confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
        </div>
        <FormError>{state.error}</FormError>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving…" : "Save password"}
        </Button>
      </form>
    </AuthCard>
  );
}
