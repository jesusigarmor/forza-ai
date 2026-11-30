import { ChevronRight, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { WorkoutLine, WorkoutView } from "@/components/plans/workout-view";
import { LinkButton } from "@/components/ui/button";
import { Card, PageHeader, Tag } from "@/components/ui/primitives";
import { askCoachHref } from "@/lib/coach-link";
import { workoutMinutes } from "@/lib/plans";
import { requireUser } from "@/server/auth/session";
import { getPlan } from "@/server/services/plans";
import { PlanActions } from "../plan-actions";

export const metadata: Metadata = { title: "Plan" };

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const plan = await getPlan(user.id, id);
  if (!plan) notFound();
  const totalHours = plan.items.reduce((s, i) => s + workoutMinutes(i.workout), 0) / 60;

  return (
    <>
      <PageHeader trail={["Plans", plan.name]} />
      <div className="mx-auto flex w-full max-w-[860px] flex-col gap-4 px-4 py-6 lg:px-6">
        <Card className="flex flex-col gap-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{plan.name}</h1>
              {plan.goal && <p className="text-[13px] text-muted">{plan.goal}</p>}
              <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
                {plan.status === "archived" && <Tag tone="neutral">Archived</Tag>}
                {plan.items.length} {plan.items.length === 1 ? "session" : "sessions"} · {totalHours.toFixed(1)} h
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <LinkButton
                size="sm"
                href={askCoachHref(
                  `Let's adjust my plan "${plan.name}" (plan ${plan.id}). Look at it and my recent data first.`,
                )}
              >
                <Sparkles className="size-3.5" aria-hidden="true" /> Edit with coach
              </LinkButton>
              <PlanActions id={plan.id} status={plan.status} />
            </div>
          </div>
        </Card>

        <Card className="flex flex-col px-5 py-2">
          {plan.items.map((item) => (
            <details key={item.id} className="group border-b border-border last:border-b-0">
              <summary className="flex cursor-pointer list-none items-center gap-2 py-3 [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  className="size-3.5 shrink-0 text-subtle transition-transform group-open:rotate-90"
                  aria-hidden="true"
                />
                <WorkoutLine workout={item.workout} date={item.date} dayLabel={item.dayLabel} />
              </summary>
              <div className="pb-4 pl-6">
                <WorkoutView workout={item.workout} />
              </div>
            </details>
          ))}
        </Card>
      </div>
    </>
  );
}
