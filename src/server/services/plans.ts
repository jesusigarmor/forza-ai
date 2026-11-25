import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { itemWorkout, PLAN_SCHEMA_VERSION, type Plan, type PlanSport, type Workout } from "@/lib/plans";
import { getDb } from "../db/client";
import { plan, planItem, workout } from "../db/schema";

/** Saves a coach-built plan (already validated) with its workouts. Returns the new plan id. */
export async function savePlan(userId: string, p: Plan, conversationId?: string | null): Promise<string> {
  return getDb().transaction(async (tx) => {
    const [created] = await tx
      .insert(plan)
      .values({ userId, name: p.name, goal: p.goal ?? null, conversationId: conversationId ?? null })
      .returning({ id: plan.id });
    if (!created) throw new Error("Couldn't save the plan.");
    const workouts = await tx
      .insert(workout)
      .values(
        p.items.map((i) => ({
          userId,
          sport: i.sport,
          name: i.name,
          structure: itemWorkout(i),
          schemaVersion: PLAN_SCHEMA_VERSION,
        })),
      )
      .returning({ id: workout.id });
    await tx.insert(planItem).values(
      p.items.map((i, position) => ({
        planId: created.id,
        workoutId: workouts[position]?.id as string,
        scheduledDate: i.date ?? null,
        dayLabel: i.day_label ?? null,
        position,
      })),
    );
    return created.id;
  });
}

export type PlanSummary = {
  id: string;
  name: string;
  goal: string | null;
  status: "active" | "archived";
  createdAt: Date;
  items: number;
  sports: PlanSport[];
  firstDate: string | null;
  lastDate: string | null;
  done: number;
};

export async function listPlans(userId: string, status: "active" | "archived" = "active"): Promise<PlanSummary[]> {
  const rows = await getDb()
    .select({
      id: plan.id,
      name: plan.name,
      goal: plan.goal,
      status: plan.status,
      createdAt: plan.createdAt,
      items: sql<number>`count(${planItem.id})::int`,
      sports: sql<PlanSport[]>`array_agg(distinct ${workout.sport})`,
      firstDate: sql<string | null>`min(${planItem.scheduledDate})::text`,
      lastDate: sql<string | null>`max(${planItem.scheduledDate})::text`,
      done: sql<number>`(count(*) filter (where ${planItem.status} = 'done'))::int`,
    })
    .from(plan)
    .leftJoin(planItem, eq(planItem.planId, plan.id))
    .leftJoin(workout, eq(workout.id, planItem.workoutId))
    .where(and(eq(plan.userId, userId), eq(plan.status, status)))
    .groupBy(plan.id)
    .orderBy(desc(plan.createdAt));
  return rows.map((r) => ({ ...r, sports: (r.sports ?? []).filter(Boolean) }));
}

export type PlanDetail = {
  id: string;
  name: string;
  goal: string | null;
  status: "active" | "archived";
  createdAt: Date;
  conversationId: string | null;
  items: Array<{
    id: string;
    date: string | null;
    dayLabel: string | null;
    status: "planned" | "done" | "partial" | "skipped";
    workout: Workout;
  }>;
};

export async function getPlan(userId: string, id: string): Promise<PlanDetail | null> {
  const db = getDb();
  const [p] = await db
    .select()
    .from(plan)
    .where(and(eq(plan.id, id), eq(plan.userId, userId)));
  if (!p) return null;
  const items = await db
    .select({
      id: planItem.id,
      date: planItem.scheduledDate,
      dayLabel: planItem.dayLabel,
      status: planItem.status,
      structure: workout.structure,
    })
    .from(planItem)
    .innerJoin(workout, eq(workout.id, planItem.workoutId))
    .where(eq(planItem.planId, id))
    .orderBy(asc(planItem.position));
  return {
    id: p.id,
    name: p.name,
    goal: p.goal,
    status: p.status,
    createdAt: p.createdAt,
    conversationId: p.conversationId,
    items: items.map((i) => ({ id: i.id, date: i.date, dayLabel: i.dayLabel, status: i.status, workout: i.structure })),
  };
}

export async function setPlanStatus(userId: string, id: string, status: "active" | "archived") {
  await getDb()
    .update(plan)
    .set({ status })
    .where(and(eq(plan.id, id), eq(plan.userId, userId)));
}

export async function deletePlan(userId: string, id: string) {
  const db = getDb();
  const items = await db
    .select({ workoutId: planItem.workoutId })
    .from(planItem)
    .innerJoin(plan, eq(plan.id, planItem.planId))
    .where(and(eq(plan.id, id), eq(plan.userId, userId)));
  await db.delete(plan).where(and(eq(plan.id, id), eq(plan.userId, userId)));
  if (items.length)
    await db.delete(workout).where(
      inArray(
        workout.id,
        items.map((i) => i.workoutId),
      ),
    );
}
