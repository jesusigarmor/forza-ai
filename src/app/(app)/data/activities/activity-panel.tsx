import { X } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { RaceButtons } from "@/components/dashboard/race-buttons";
import { sportTone } from "@/components/data-table/activities-table";
import { LinkButton } from "@/components/ui/button";
import { InfoTip } from "@/components/ui/info-tip";
import { Card, Inner, Tag } from "@/components/ui/primitives";
import { buildActivityView, type MetricSection } from "@/lib/activity-metrics";
import { cn } from "@/lib/cn";
import { askCoachHref } from "@/lib/coach-link";
import { formatDistance, formatDuration, formatFullDay, formatNumber, sportLabel, type Units } from "@/lib/format";
import { METRIC_HELP } from "@/lib/metric-help";
import { type ActivityDetail, getActivityLiveDetails } from "@/server/services/activities";
import { getRaceFlag } from "@/server/services/dashboard";
import { setRaceAction } from "../../dashboard/actions";

const SPLIT_LABEL: Record<string, string> = {
  INTERVAL_ACTIVE: "Active intervals",
  INTERVAL_REST: "Rest",
  INTERVAL_WARMUP: "Warm-up",
  INTERVAL_COOLDOWN: "Cool-down",
  INTERVAL_RECOVERY: "Recovery",
  RWD_RUN: "Running",
  RWD_WALK: "Walking",
  RWD_STAND: "Standing",
  ASCENT_SPLIT: "Climbing",
  DESCENT_SPLIT: "Descending",
};

const FEEL: Record<number, string> = { 0: "Very weak", 25: "Weak", 50: "Normal", 75: "Strong", 100: "Very strong" };

function Rows({ rows }: { rows: Array<{ label: string; value: string }> }) {
  return (
    <Inner className="tabular flex flex-col gap-2 px-4 py-3.5 text-[13px]">
      {rows.map((r) => (
        <div key={r.label} className="flex justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted">
            {r.label}
            {METRIC_HELP[r.label] && <InfoTip label={r.label} text={METRIC_HELP[r.label] as string} />}
          </span>
          <span className="text-right">{r.value}</span>
        </div>
      ))}
    </Inner>
  );
}

function SectionCard({ section }: { section: MetricSection }) {
  return (
    <Card className="flex flex-col gap-2.5 p-4">
      <span className="text-sm font-semibold">{section.title}</span>
      <Rows rows={section.rows} />
    </Card>
  );
}

const ZONE_SHADES = ["#404040", "#6b6b6b", "#a3a3a3", "#d4d4d4", "#fafafa"];

/** Stored data (instant, per-sport metrics) + live Garmin details (streamed in). */
export async function ActivityPanel({
  activity: a,
  units,
  closeHref,
  wide = false,
}: {
  activity: ActivityDetail;
  units: Units;
  closeHref?: string;
  wide?: boolean;
}) {
  const view = buildActivityView(a, units);
  const endurance = a.sport === "run" || a.sport === "bike" || a.sport === "swim";
  const garminRace = (a.raw as { eventType?: { typeKey?: string } } | null)?.eventType?.typeKey === "race";
  const isRace = endurance ? ((await getRaceFlag(a.userId, a.id)) ?? garminRace) : false;
  const zoneTotal = (view.zones ?? []).reduce((sum, z) => sum + z, 0);
  const iconLink =
    "grid size-[30px] place-items-center rounded-full border border-border-strong text-muted hover:text-foreground";

  return (
    <div className={cn("flex flex-col gap-3.5", !wide && "p-4")}>
      <div className="flex items-center gap-1.5">
        <Tag tone={sportTone[a.sport]}>{sportLabel[a.sport]}</Tag>
        {isRace && <Tag tone="warning">Race</Tag>}
        <div className="flex-1" />
        {closeHref && (
          <Link href={closeHref} scroll={false} aria-label="Close" className={iconLink}>
            <X className="size-3.5" />
          </Link>
        )}
      </div>

      <div className="flex flex-col">
        <h2 className="text-[22px] font-semibold tracking-[-0.02em]">{a.name ?? "Untitled activity"}</h2>
        <span className="text-xs text-muted">{formatFullDay(a.localDate)}</span>
      </div>

      <div className="tabular flex flex-wrap items-baseline gap-x-2.5">
        <span className="text-[34px] leading-tight font-semibold tracking-[-0.03em]">{view.headline.value}</span>
        {view.headline.detail && <span className="text-[13px] text-muted">{view.headline.detail}</span>}
      </div>

      <div className={cn("grid gap-3.5", wide && "md:grid-cols-2")}>
        {view.sections.map((section) => (
          <SectionCard key={section.title} section={section} />
        ))}

        {view.exercises.length > 0 && (
          <Card className="flex flex-col gap-2.5 p-4">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              Exercises
              <InfoTip label="Exercises" text={METRIC_HELP.Exercises as string} />
            </span>
            <table className="tabular w-full border-collapse text-[13px]">
              <thead>
                <tr className="text-xs text-subtle">
                  <th className="pb-1 text-left font-medium">Exercise</th>
                  <th className="text-right font-medium">Sets</th>
                  <th className="text-right font-medium">Reps</th>
                  {view.exercises.some((e) => e.weight) && <th className="text-right font-medium">Max weight</th>}
                </tr>
              </thead>
              <tbody>
                {view.exercises.map((e) => (
                  <tr key={e.name} className="border-t border-border">
                    <td className="py-1.5">{e.name}</td>
                    <td className="text-right">{e.sets}</td>
                    <td className="text-right">{e.reps ?? "—"}</td>
                    {view.exercises.some((x) => x.weight) && <td className="text-right">{e.weight ?? "—"}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}

        {view.zones && zoneTotal > 0 && (
          <Card className="flex flex-col gap-2 p-4">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              Time in heart rate zones
              <InfoTip label="Time in heart rate zones" text={METRIC_HELP["Time in heart rate zones"] as string} />
            </span>
            <div className="flex h-2 gap-0.5" role="img" aria-label="Time in heart rate zones 1 to 5">
              {view.zones.map((z, i) =>
                z > 0 ? (
                  <div
                    // biome-ignore lint/suspicious/noArrayIndexKey: zones are positional (1–5)
                    key={i}
                    className="rounded-full"
                    style={{ flex: z, background: ZONE_SHADES[i] }}
                  />
                ) : null,
              )}
            </div>
            <span className="tabular text-xs text-muted">
              {view.zones
                .map((z, i) => ({ z, i }))
                .filter(({ z }) => z > 0)
                .map(({ z, i }) => `Z${i + 1} ${Math.round((z / zoneTotal) * 100)}%`)
                .join(" · ")}
            </span>
          </Card>
        )}

        <Suspense fallback={<Card className="p-4 text-[13px] text-muted">Loading more from Garmin…</Card>}>
          <LiveDetails userId={a.userId} id={a.id} sport={a.sport} units={units} />
        </Suspense>
      </div>

      <div className="flex flex-wrap gap-2">
        <LinkButton
          href={askCoachHref(
            `How did my ${sportLabel[a.sport].toLowerCase()} "${a.name ?? "activity"}" on ${a.localDate} (activity ${a.id}) go, and what does it mean for my training?`,
          )}
        >
          Ask the coach
        </LinkButton>
        <LinkButton href={`https://connect.garmin.com/modern/activity/${a.id}`} variant="outline" target="_blank">
          Open in Garmin Connect
        </LinkButton>
        {endurance && <RaceButtons activityId={a.id} mode={isRace ? "confirmed" : "none"} onSet={setRaceAction} />}
      </div>
    </div>
  );
}

async function LiveDetails({
  userId,
  id,
  sport,
  units,
}: {
  userId: string;
  id: number;
  sport: ActivityDetail["sport"];
  units: Units;
}) {
  let live: Awaited<ReturnType<typeof getActivityLiveDetails>>;
  try {
    live = await getActivityLiveDetails(userId, id);
  } catch {
    return <Card className="p-4 text-[13px] text-muted">Couldn't load more details from Garmin right now.</Card>;
  }
  if (!live) return null;

  const m = live.metrics;
  const rows = [
    m.locationName && { label: "Location", value: m.locationName },
    m.avgTemperature != null && { label: "Temperature", value: `${formatNumber(m.avgTemperature)} °C` },
    m.avgRespiration != null && { label: "Respiration", value: `${formatNumber(m.avgRespiration)} brpm` },
    m.recoveryHeartRate != null && { label: "Recovery heart rate", value: `${formatNumber(m.recoveryHeartRate)} bpm` },
    m.perceivedEffort != null && {
      label: "Perceived effort",
      value: `${formatNumber(m.perceivedEffort > 10 ? m.perceivedEffort / 10 : m.perceivedEffort)} / 10`,
    },
    m.feel != null && FEEL[m.feel] && { label: "How you felt", value: FEEL[m.feel] as string },
  ].filter((x): x is { label: string; value: string } => Boolean(x));

  // Split summaries only make sense for endurance sessions.
  const splits = sport === "strength" ? [] : live.splits.filter((s) => s.durationS);
  if (!rows.length && !splits.length) return null;

  return (
    <Card className="flex flex-col gap-2.5 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">More from Garmin</span>
        <Tag tone="info" className="text-muted">
          Live
        </Tag>
      </div>
      {rows.length > 0 && <Rows rows={rows} />}
      {splits.length > 0 && (
        <table className="tabular w-full border-collapse text-xs">
          <thead>
            <tr className="text-subtle">
              <th className="py-1 text-left font-medium">
                <span className="inline-flex items-center gap-1">
                  Split
                  <InfoTip label="Split" side="bottom" text={METRIC_HELP.Split as string} />
                </span>
              </th>
              <th className="text-right font-medium">Distance</th>
              <th className="text-right font-medium">Time</th>
              <th className="text-right font-medium">HR</th>
            </tr>
          </thead>
          <tbody>
            {splits.map((s, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: split summaries have no id
              <tr key={i} className="border-t border-border">
                <td className="py-1.5">
                  {SPLIT_LABEL[s.type] ?? s.type.replaceAll("_", " ").toLowerCase()}
                  {s.count ? <span className="text-muted"> ×{s.count}</span> : null}
                </td>
                <td className="text-right">{formatDistance(s.distanceM, units)}</td>
                <td className="text-right">{formatDuration(s.durationS)}</td>
                <td className="text-right text-muted">{formatNumber(s.avgHr)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
