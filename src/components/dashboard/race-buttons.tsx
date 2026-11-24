"use client";

import { useTransition } from "react";
import { Button } from "../ui/button";

/** Confirm/dismiss a suggested race, or toggle "race" on any activity. */
export function RaceButtons({
  activityId,
  mode,
  onSet,
}: {
  activityId: number;
  mode: "suggested" | "confirmed" | "none";
  onSet: (activityId: number, isRace: boolean) => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  const set = (isRace: boolean) => startTransition(() => onSet(activityId, isRace));

  if (mode === "suggested") {
    return (
      <span className="flex gap-1.5">
        <Button size="sm" disabled={pending} onClick={() => set(true)}>
          It was a race
        </Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => set(false)}>
          Not a race
        </Button>
      </span>
    );
  }
  return (
    <Button size="sm" variant="outline" disabled={pending} onClick={() => set(mode !== "confirmed")}>
      {mode === "confirmed" ? "Remove race mark" : "Mark as race"}
    </Button>
  );
}
