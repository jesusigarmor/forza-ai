"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { BEST_HELP, bestDistanceM, formatBest, formatGap, type PersonalBest } from "@/lib/dashboard";
import { formatDay, formatPace, type Units } from "@/lib/format";
import { InfoTip } from "../ui/info-tip";
import { Inner, Tag } from "../ui/primitives";

const activityHref = (id: number) => `/data/activities?selected=${id}&range=all`;

/** One sport's personal bests: pick a record, see the best and the top 5 attempts. */
export function BestPicker({ bests, units, newSince }: { bests: PersonalBest[]; units: Units; newSince: string }) {
  const recorded = bests.filter((b) => b.value != null);
  const [key, setKey] = useState(recorded[0]?.key ?? bests[0]?.key);
  // Fall back to the first recorded best when the chosen one has no value (e.g. after switching to "This year").
  const selected = bests.find((b) => b.key === key && b.value != null) ?? recorded[0] ?? bests[0];
  if (!selected) return null;

  const groups = Map.groupBy(bests, (b) => b.group);
  const distance = bestDistanceM(selected);
  const pace = (seconds: number) => (distance ? formatPace(selected.sport, distance, seconds, units) : null);
  const isNew = Boolean(selected.date && selected.date >= newSince);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        {[...groups.entries()].map(([group, list]) => (
          <div key={group} className="flex flex-wrap items-center gap-1.5">
            {groups.size > 1 && <span className="w-16 text-xs text-subtle">{group}</span>}
            {list.map((b) => (
              <button
                key={b.key}
                type="button"
                aria-pressed={b.key === selected.key}
                disabled={b.value == null}
                onClick={() => setKey(b.key)}
                className={cn(
                  "h-7 rounded-full border px-3 text-xs",
                  b.key === selected.key
                    ? "border-border-strong bg-border-strong text-foreground"
                    : "border-border text-muted hover:text-foreground",
                  b.value == null && "cursor-not-allowed opacity-40 hover:text-muted",
                )}
              >
                {b.short}
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Inner className="flex flex-col gap-1 px-5 py-4">
          <span className="flex items-center gap-1.5 text-xs text-muted">
            {selected.label}
            {BEST_HELP[selected.key] && <InfoTip label={selected.label} text={BEST_HELP[selected.key] as string} />}
          </span>
          <span className="tabular text-[34px] leading-tight font-semibold tracking-[-0.03em]">
            {formatBest(selected, selected.value, units)}
          </span>
          {selected.value != null && pace(selected.value) && (
            <span className="tabular text-sm text-muted">{pace(selected.value)}</span>
          )}
          {selected.activityId && selected.date ? (
            <Link
              href={activityHref(selected.activityId)}
              className="mt-1 truncate text-[13px] text-muted hover:text-foreground"
            >
              {formatDay(selected.date)} · {selected.activityName ?? "Untitled"}
            </Link>
          ) : (
            <span className="mt-1 text-[13px] text-muted">Not recorded yet</span>
          )}
          {(isNew || selected.garminPr) && (
            <span className="mt-1 flex gap-1.5">
              {isNew && <Tag tone="success">New</Tag>}
              {selected.garminPr && <Tag tone="neutral">Garmin PR</Tag>}
            </span>
          )}
        </Inner>

        <div className="flex flex-col">
          <span className="pb-1 text-xs text-muted">Top {selected.attempts.length}</span>
          {selected.attempts.map((a, i) => (
            <Link
              key={a.activityId}
              href={activityHref(a.activityId)}
              className="tabular flex items-center gap-3 border-t border-border px-1 py-2 text-[13px] hover:bg-[#1c1c1c]"
            >
              <span className="w-4 text-subtle">{i + 1}</span>
              <span className="w-20">{formatBest(selected, a.value, units)}</span>
              <span className="min-w-0 flex-1 truncate text-muted">{a.activityName ?? "Untitled"}</span>
              <span className="hidden text-muted sm:inline">{formatDay(a.date)}</span>
              <span className="w-16 text-right text-xs text-muted">
                {selected.value != null ? formatGap(selected, a.value, selected.value, units) : ""}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
