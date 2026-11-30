"use client";

import { useActionState } from "react";
import { AuthCard } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { FormError, Input, Label } from "@/components/ui/primitives";
import { type RedeemState, redeemInviteCode } from "./actions";

export function CodeForm() {
  const [state, action, pending] = useActionState<RedeemState, FormData>(redeemInviteCode, {});
  return (
    <AuthCard>
      <form action={action} className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="invite-code">Invite code</Label>
          <Input
            id="invite-code"
            name="code"
            required
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="FORZA-XXXX-XXXX"
            className="tabular tracking-wider uppercase"
          />
        </div>
        <FormError>{state.error}</FormError>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Checking…" : "Continue"}
        </Button>
      </form>
    </AuthCard>
  );
}
