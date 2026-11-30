import { Bed } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDay, type SportKey } from "@/lib/format";
import { type Workout, workoutMinutes } from "@/lib/plans";
import { SportIcon } from "../ui/sport-icon";

/** Zone 1–5 read from a target like "Z4", "Z2-Z3", "threshold"; 0 when unknown. */
function zoneOf(target?: string): number {
  const m = /z\s?([1-5])/i.exec(target ?? "");
  if (m) return Number(m[1]);
  if (/threshold|tempo/i.test(target ?? "")) return 4;
  if (/vo2|max|sprint/i.test(target ?? "")) return 5;
  if (/easy|recovery/i.test(target ?? "")) return 1;
  return 0;
}
const ZONE_SHADE = ["#2e2e2e", "#404040", "#6b6b6b", "#a3a3a3", "#d4d4d4", "#fafafa"];

/** Ordered list items with a stable position id (they have no id of their own). */
const withIds = <T,>(list: T[]) => list.map((item, id) => ({ ...item, id }));

const minutesText = (m: number) =>
  m >= 60 ? `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, "0")}m` : `${Math.round(m)} min`;

/** Run/bike intensity strip: one block per step (repeats expanded), width ∝ time, height and shade by zone. */
function IntensityStrip({ w }: { w: Extract<Workout, { sport: "run" | "bike" }> }) {
  const blocks = w.steps.flatMap((s) =>
    Array.from({ length: s.repeat ?? 1 }, () => ({
      minutes: s.duration_min ?? (s.distance_km ?? 1) * 5,
      zone: zoneOf(s.target),
    })),
  );
  const total = blocks.reduce((sum, b) => sum + b.minutes, 0) || 1;
  return (
    <div className="flex h-10 items-end gap-px" role="img" aria-label="Intensity by step">
      {blocks.map((b, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: blocks have no identity besides their order.
          key={i}
          className="rounded-t-[3px]"
          style={{
            width: `${(b.minutes / total) * 100}%`,
            height: `${20 + Math.max(b.zone, 1) * 16}%`,
            background: ZONE_SHADE[b.zone],
          }}
        />
      ))}
    </div>
  );
}

const KIND_LABEL: Record<string, string> = {
  warmup: "Warm-up",
  steady: "Steady",
  interval: "Interval",
  recovery: "Recovery",
  cooldown: "Cool-down",
  main: "Main",
  drill: "Drill",
  kick: "Kick",
  pull: "Pull",
};

/** The body of one workout, by sport. */
export function WorkoutView({ workout: w }: { workout: Workout }) {
  if (w.sport === "rest") {
    return <p className="text-[13px] text-muted">Rest day{w.summary ? ` · ${w.summary}` : ""}</p>;
  }
  return (
    <div className="flex flex-col gap-3 text-[13px]">
      {w.summary && <p className="text-muted">{w.summary}</p>}
      {(w.sport === "run" || w.sport === "bike") && (
        <>
          <IntensityStrip w={w} />
          <ol className="flex flex-col">
            {withIds(w.steps).map((s) => (
              <li
                key={s.id}
                className="tabular flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t border-border py-1.5"
              >
                <span className="w-20 text-muted">{KIND_LABEL[s.kind]}</span>
                <span>
                  {s.repeat && s.repeat > 1 ? `${s.repeat} × ` : ""}
                  {s.duration_min ? `${s.duration_min} min` : `${s.distance_km} km`}
                </span>
                {s.target && (
                  <span className="rounded-full border border-border px-2 text-xs text-[#d4d4d4]">{s.target}</span>
                )}
                {s.note && <span className="text-xs text-muted">{s.note}</span>}
              </li>
            ))}
          </ol>
        </>
      )}
      {w.sport === "swim" && (
        <ol className="flex flex-col">
          {w.pool_length_m && <li className="pb-1 text-xs text-muted">{w.pool_length_m} m pool</li>}
          {withIds(w.sets).map((s) => (
            <li
              key={s.id}
              className="tabular flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t border-border py-1.5"
            >
              <span className="w-20 text-muted">{KIND_LABEL[s.kind]}</span>
              <span>
                {s.reps > 1 ? `${s.reps} × ` : ""}
                {s.distance_m} m {s.stroke !== "free" ? s.stroke : ""}
              </span>
              {s.target && (
                <span className="rounded-full border border-border px-2 text-xs text-[#d4d4d4]">{s.target}</span>
              )}
              {s.rest_s ? <span className="text-xs text-muted">{s.rest_s} s rest</span> : null}
              {s.note && <span className="text-xs text-muted">{s.note}</span>}
            </li>
          ))}
        </ol>
      )}
      {w.sport === "strength" && (
        <ol className="flex flex-col">
          {withIds(w.exercises).map((e) => (
            <li
              key={e.id}
              className="tabular flex flex-wrap items-center gap-x-3 gap-y-0.5 border-t border-border py-1.5"
            >
              <span className="min-w-36 font-medium">{e.name}</span>
              <span>
                {e.sets} × {e.reps}
              </span>
              {e.weight && <span className="text-muted">{e.weight}</span>}
              {e.rest_s ? <span className="text-xs text-muted">{e.rest_s} s rest</span> : null}
              {e.muscle_group && (
                <span className="rounded-full border border-border px-2 text-xs text-muted">
                  {e.muscle_group.replace("_", " ")}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** One line of a plan: when, sport, name and duration. */
export function WorkoutLine({
  workout: w,
  date,
  dayLabel,
  className,
}: {
  workout: Workout;
  date?: string | null;
  dayLabel?: string | null;
  className?: string;
}) {
  const minutes = workoutMinutes(w);
  return (
    <span className={cn("flex min-w-0 flex-1 items-center gap-3 text-[13px]", className)}>
      <span className="tabular w-24 shrink-0 text-xs text-muted">{date ? formatDay(date) : (dayLabel ?? "")}</span>
      {w.sport === "rest" ? (
        <span className="inline-grid size-[26px] shrink-0 place-items-center rounded-md border border-border-strong bg-inner text-muted">
          <Bed className="size-3.5" aria-hidden="true" />
        </span>
      ) : (
        <SportIcon sport={w.sport as SportKey} />
      )}
      <span className="min-w-0 flex-1 truncate">{w.name}</span>
      {minutes > 0 && <span className="tabular shrink-0 text-xs text-muted">{minutesText(minutes)}</span>}
    </span>
  );
}
