"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, FormError, Inner, Input, Label } from "@/components/ui/primitives";
import { Select } from "@/components/ui/select";
import { type CreateInviteState, createInvite, createResetLink } from "./actions";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

export function CreateInviteForm() {
  const [state, action, pending] = useActionState<CreateInviteState, FormData>(createInvite, {});

  return (
    <Card className="flex flex-col gap-4 p-[22px]">
      <div className="flex flex-col">
        <span className="text-xs text-muted">Forza is invite-only</span>
        <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Invite someone</h1>
      </div>
      <form action={action} className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-48 flex-1 flex-col gap-1.5">
          <Label htmlFor="invite-label">Who is it for? (optional)</Label>
          <Input id="invite-label" name="label" placeholder="e.g. Marta, running club" maxLength={80} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="invite-role">Role</Label>
          <Select
            id="invite-role"
            name="role"
            defaultValue="user"
            options={[
              { value: "user", label: "User" },
              { value: "admin", label: "Admin" },
            ]}
          />
        </div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Creating…" : "Create invite code"}
        </Button>
      </form>
      <FormError>{state.error}</FormError>
      {state.code && (
        <Inner className="flex flex-wrap items-center gap-3 px-[18px] py-4">
          <div className="flex flex-1 flex-col">
            <span className="text-xs text-muted">
              Code{state.label ? ` for ${state.label}` : ""} · copy it now, it won't be shown again
            </span>
            <span className="tabular text-xl font-semibold tracking-wider">{state.code}</span>
          </div>
          <CopyButton text={state.code} />
        </Inner>
      )}
    </Card>
  );
}

export function CopyResetLink({ userId }: { userId: string }) {
  const [url, setUrl] = useState<string>();
  const [pending, startTransition] = useTransition();

  if (url) {
    return (
      <span className="flex items-center gap-1.5">
        <span className="max-w-40 truncate text-xs text-muted" title={url}>
          {url}
        </span>
        <CopyButton text={url} />
      </span>
    );
  }

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() => startTransition(async () => setUrl((await createResetLink(userId)).url))}
    >
      {pending ? "Creating…" : "Reset link"}
    </Button>
  );
}
