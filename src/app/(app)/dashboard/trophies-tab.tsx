import Link from "next/link";
import { BestPicker } from "@/components/dashboard/best-picker";
import { RaceButtons } from "@/components/dashboard/race-buttons";
import { sportTone } from "@/components/data-table/activities-table";
import { InfoTip } from "@/components/ui/info-tip";
import { Card, Tag } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { formatDay, formatDistance, formatDuration, formatPace, sportLabel, type Units } from "@/lib/format";
import { getPersonalBests, getRaces } from "@/server/services/dashboard";
import { setRaceAction } from "./actions";
import { type DashParams, dashHref } from "./shared";

const SPORTS = ["run", "bike", "swim"] as const;
const activityHref = (id: number) => `/data/activities?selected=${id}&range=all`;

export async function TrophiesTab({ userId, params, units }: { userId: string; params: DashParams; units: Units }) {
  const period = params.period === "year" ? "year" : "all";
  const yearStart = `${new Date().getUTCFullYear()}-01-01`;
  const [bests, races] = await Promise.all([
    getPersonalBests(userId, period === "year" ? yearStart : undefined),
    getRaces(userId),
  ]);
  const newSince = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const suggested = races.filter((r) => r.status === "suggested");
  const confirmed = races.filter((r) => r.status === "confirmed");
  const byYear = Map.groupBy(confirmed, (r) => r.date.slice(0, 4));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col">
          <h2 className="text-lg font-semibold">Personal bests</h2>
          <span className="text-xs text-muted">Pick a record to see your best and your top 5 attempts</span>
        </div>
        <div className="flex gap-0.5 rounded-full border border-border bg-card p-[3px]">
          {(["all", "year"] as const).map((p) => (
            <Link
              key={p}
              href={dashHref(params, { period: p === "all" ? null : "year" })}
              scroll={false}
              aria-current={period === p ? "true" : undefined}
              className={cn(
                "flex h-[26px] items-center rounded-full px-3 text-xs",
                period === p ? "bg-border-strong text-foreground" : "text-muted hover:text-foreground",
              )}
            >
              {p === "all" ? "All time" : "This year"}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2">
        {SPORTS.map((sport) => {
          const list = bests.filter((b) => b.sport === sport);
          if (!list.some((b) => b.value)) return null;
          return (
            <Card key={sport} className="flex min-w-0 flex-col gap-3 p-5">
              <span>
                <Tag tone={sportTone[sport]}>{sportLabel[sport]}</Tag>
              </span>
              <BestPicker bests={list} units={units} newSince={newSince} />
            </Card>
          );
        })}
      </div>

      <div className="mt-2 flex flex-col">
        <h2 className="flex items-center gap-1.5 text-lg font-semibold">
          Races
          <InfoTip
            label="Races"
            text="Garmin rarely tags races, so Forza suggests activities at a standard distance with a race-like name. Confirm or dismiss them; you can also mark any activity as a race from its detail panel."
          />
        </h2>
        <span className="text-xs text-muted">PR marks your fastest race at each distance</span>
      </div>

      {suggested.length > 0 && (
        <Card className="flex flex-col gap-2 p-5">
          <h3 className="text-sm font-semibold">Were these races?</h3>
          {suggested.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 border-t border-border py-2.5 text-[13px]">
              <Tag tone={sportTone[r.sport]}>{r.classLabel ?? sportLabel[r.sport]}</Tag>
              <Link href={activityHref(r.id)} className="min-w-0 flex-1 truncate hover:underline">
                {r.name ?? "Untitled"}
              </Link>
              <span className="tabular text-muted">
                {formatDay(r.date)} · {formatDuration(r.durationS)}
              </span>
              <RaceButtons activityId={r.id} mode="suggested" onSet={setRaceAction} />
            </div>
          ))}
        </Card>
      )}

      {confirmed.length === 0 ? (
        <Card className="p-5 text-sm text-muted">No confirmed races yet.</Card>
      ) : (
        [...byYear.entries()].map(([year, list]) => (
          <Card key={year} className="flex flex-col gap-1 p-5">
            <h3 className="text-sm font-semibold">{year}</h3>
            {list.map((r) => (
              <Link
                key={r.id}
                href={activityHref(r.id)}
                className="tabular flex flex-wrap items-center gap-3 border-t border-border py-2.5 text-[13px] hover:bg-[#1c1c1c]"
              >
                <Tag tone={sportTone[r.sport]}>{r.classLabel ?? sportLabel[r.sport]}</Tag>
                <span className="min-w-0 flex-1 truncate">{r.name ?? "Untitled"}</span>
                {r.isPr && <Tag tone="success">PR</Tag>}
                <span className="text-muted">{formatDay(r.date)}</span>
                <span>{formatDuration(r.durationS)}</span>
                <span className="w-24 text-right text-muted">
                  {formatPace(r.sport, r.distanceM, r.movingS ?? r.durationS, units)}
                </span>
                <span className="w-20 text-right text-muted">{formatDistance(r.distanceM, units, r.sport)}</span>
              </Link>
            ))}
          </Card>
        ))
      )}
    </div>
  );
}
