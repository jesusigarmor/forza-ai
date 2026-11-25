"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deletePlanAction, setPlanStatusAction } from "./actions";

export function PlanActions({ id, status }: { id: string; status: "active" | "archived" }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => startTransition(() => setPlanStatusAction(id, status === "active" ? "archived" : "active"))}
      >
        {status === "active" ? "Archive" : "Restore"}
      </Button>
      {confirming ? (
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => startTransition(() => deletePlanAction(id))}
        >
          Delete for good?
        </Button>
      ) : (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(true)}>
          Delete
        </Button>
      )}
    </div>
  );
}
