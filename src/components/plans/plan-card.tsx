"use client";

import { Check, ChevronRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { itemWorkout, type Plan, workoutMinutes } from "@/lib/plans";
import { Button } from "../ui/button";
import { WorkoutLine, WorkoutView } from "./workout-view";

/**
 * A plan the coach proposed (propose_plan tool), shown in the chat: sessions you can open, and a
 * Save button that adds it to the library. Drafts that failed the coaching rules are not shown;
 * the coach fixes them and proposes again.
 */
export function PlanCard({
  plan,
  state,
  ok,
  conversationId,
}: {
  plan: Plan;
  state?: string;
  ok: boolean;
  conversationId: string;
}) {
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const checking = state !== "output-available" && state !== "output-error";

  if (checking) {
    return (
      <span className="flex items-center gap-2 text-xs text-muted">
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> Checking the plan…
      </span>
    );
  }
  if (!ok) {
    return <span className="text-xs text-muted">Draft needed changes; revising…</span>;
  }

  const totalMinutes = plan.items.reduce((sum, i) => sum + workoutMinutes(i), 0);

  async function save() {
    setSaving(true);
    setError(null);
    const res = await fetch("/api/plans", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan, conversationId }),
    });
    setSaving(false);
    if (!res.ok) {
      setError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn't save the plan.");
      return;
    }
    setSaved(((await res.json()) as { id: string }).id);
  }

  return (
    <section className="flex flex-col gap-3 rounded-card border border-border-strong bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <h3 className="text-[15px] font-semibold">{plan.name}</h3>
          <span className="text-xs text-muted">
            {plan.items.length} {plan.items.length === 1 ? "session" : "sessions"}
            {totalMinutes > 0 ? ` · ${Math.round(totalMinutes / 6) / 10} h in total` : ""}
            {plan.goal ? ` · ${plan.goal}` : ""}
          </span>
        </div>
        {saved ? (
          <Link
            href={`/plans/${saved}`}
            className="flex h-8 items-center gap-1.5 rounded-full border border-border-strong px-3.5 text-[13px] hover:bg-hover"
          >
            <Check className="size-3.5" aria-hidden="true" /> Saved · Open
          </Link>
        ) : (
          <Button size="sm" disabled={saving} onClick={save}>
            {saving ? "Saving…" : "Save to library"}
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-[13px] text-danger-soft">
          {error}
        </p>
      )}
      <div className="flex flex-col">
        {plan.items.map((item, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: items are an ordered draft without ids.
          <details key={i} className="group border-t border-border">
            <summary className="flex cursor-pointer list-none items-center gap-2 py-2 [&::-webkit-details-marker]:hidden">
              <ChevronRight
                className="size-3.5 shrink-0 text-subtle transition-transform group-open:rotate-90"
                aria-hidden="true"
              />
              <WorkoutLine workout={itemWorkout(item)} date={item.date} dayLabel={item.day_label} />
            </summary>
            <div className="pb-3 pl-6">
              <WorkoutView workout={itemWorkout(item)} />
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
