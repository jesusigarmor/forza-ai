import type { Metadata } from "next";
import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/primitives";
import { SportIcon } from "@/components/ui/sport-icon";
import { ViewChips } from "@/components/ui/view-chips";
import { askCoachHref } from "@/lib/coach-link";
import { formatDay, type SportKey } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { listPlans } from "@/server/services/plans";

export const metadata: Metadata = { title: "Plans" };

export default async function PlansPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { user } = await requireUser();
  const view = (await searchParams).view === "archived" ? "archived" : "active";
  const plans = await listPlans(user.id, view);

  return (
    <>
      <PageHeader
        trail={["Plans"]}
        nav={
          <ViewChips
            label="Plans"
            current={view}
            groups={[
              {
                views: [
                  { key: "active", label: "Active", href: "/plans" },
                  { key: "archived", label: "Archived", href: "/plans?view=archived" },
                ],
              },
            ]}
          />
        }
        actions={
          <LinkButton href={askCoachHref("Build me a training plan for the next two weeks.")} size="sm">
            New with coach
          </LinkButton>
        }
      />
      <div className="flex w-full flex-col gap-3 px-4 py-6 lg:px-6">
        {plans.length === 0 ? (
          <Card className="flex flex-col items-start gap-3 p-6">
            <h1 className="text-lg font-semibold">{view === "active" ? "No plans yet" : "No archived plans"}</h1>
            <p className="text-[13px] text-muted">
              Ask the coach for a session, a routine or a multi-week block. It builds it from your Garmin data, and you
              save it here with one click.
            </p>
            <div className="flex flex-wrap gap-2">
              {["Plan my next 7 days", "A 2-day strength routine for runners", "A swim session for tomorrow"].map(
                (q) => (
                  <LinkButton key={q} href={askCoachHref(q)} size="sm" variant="outline">
                    {q}
                  </LinkButton>
                ),
              )}
            </div>
          </Card>
        ) : (
          plans.map((p) => (
            <Link key={p.id} href={`/plans/${p.id}`} className="block">
              <Card className="flex flex-wrap items-center gap-4 p-5 transition-colors hover:border-border-strong">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-semibold">{p.name}</span>
                  <span className="truncate text-xs text-muted">
                    {p.items} {p.items === 1 ? "session" : "sessions"}
                    {p.firstDate
                      ? ` · ${formatDay(p.firstDate)}${p.lastDate && p.lastDate !== p.firstDate ? ` – ${formatDay(p.lastDate)}` : ""}`
                      : " · any week"}
                    {p.goal ? ` · ${p.goal}` : ""}
                  </span>
                </div>
                <span className="flex gap-1.5">
                  {p.sports
                    .filter((s) => s !== "rest")
                    .map((s) => (
                      <SportIcon key={s} sport={s as SportKey} />
                    ))}
                </span>
              </Card>
            </Link>
          ))
        )}
      </div>
    </>
  );
}
