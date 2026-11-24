"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Inner, Input, Label } from "@/components/ui/primitives";
import { type ConnectState, connectGarminAction, disconnectGarminAction } from "./actions";

export function ConnectForm({ mode }: { mode: "new" | "replace" | "expired" }) {
  const [state, action, pending] = useActionState<ConnectState, FormData>(connectGarminAction, {});
  const [open, setOpen] = useState(mode !== "replace");

  if (!open) {
    return (
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setOpen(true)}>
          Replace API key
        </Button>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="garmin-api-key">{mode === "new" ? "Garmin API key" : "New Garmin API key"}</Label>
        <Input
          id="garmin-api-key"
          name="apiKey"
          type="password"
          autoComplete="off"
          spellCheck={false}
          required
          placeholder="Paste your personal API key"
        />
      </div>
      <FormError>{state.error}</FormError>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Checking with Garmin…" : mode === "new" ? "Connect Garmin" : "Save new key"}
        </Button>
        {mode === "replace" && (
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

export function DisconnectPanel() {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <div>
        <Button variant="danger" onClick={() => setConfirming(true)}>
          Disconnect
        </Button>
      </div>
    );
  }

  return (
    <form action={disconnectGarminAction} className="flex flex-col gap-3 rounded-card border border-[#3a2424] p-4">
      <strong className="text-sm font-semibold">Disconnect Garmin?</strong>
      <p className="text-[13px] text-muted">
        Forza stops reading from Garmin and deletes the saved key. Choose what happens to the data already imported.
      </p>
      <fieldset className="m-0 border-0 p-0">
        <legend className="sr-only">Imported data</legend>
        <Inner className="flex flex-col gap-2.5 px-4 py-3 text-sm">
          <label htmlFor="keep-data" className="flex items-center gap-2.5">
            <input id="keep-data" type="radio" name="data" value="keep" defaultChecked /> Keep my imported data
          </label>
          <label htmlFor="delete-data" className="flex items-center gap-2.5">
            <input id="delete-data" type="radio" name="data" value="delete" /> Delete my imported data
          </label>
        </Inner>
      </fieldset>
      <div className="flex gap-2">
        <Button type="submit" className="bg-danger-soft text-[#1a0b0b] hover:bg-[#fecaca]">
          Disconnect
        </Button>
        <Button variant="outline" onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
