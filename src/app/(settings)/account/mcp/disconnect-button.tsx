"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { disconnectAppAction } from "./actions";

export function DisconnectButton({ clientId }: { clientId: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() => startTransition(() => disconnectAppAction(clientId))}
    >
      {pending ? "Disconnecting…" : "Disconnect"}
    </Button>
  );
}
