"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

/** Sends the decision; Better Auth answers with a redirect back to the client, which the auth client follows. */
export function ConsentButtons() {
  const [pending, setPending] = useState<"allow" | "deny" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(accept: boolean) {
    setPending(accept ? "allow" : "deny");
    setError(null);
    const { error: consentError } = await authClient.oauth2.consent({ accept });
    if (consentError) {
      setError(consentError.message ?? "Couldn't complete the request. Start again from the app.");
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {error && (
        <p role="alert" className="text-[13px] text-danger-soft">
          {error}
        </p>
      )}
      <Button size="lg" disabled={pending !== null} onClick={() => decide(true)}>
        {pending === "allow" ? "Allowing…" : "Allow"}
      </Button>
      <Button size="lg" variant="ghost" disabled={pending !== null} onClick={() => decide(false)}>
        {pending === "deny" ? "Cancelling…" : "Deny"}
      </Button>
    </div>
  );
}
