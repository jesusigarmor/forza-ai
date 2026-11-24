"use client";

import { Activity, CalendarRange, LayoutList } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { type SportKey, sportLabel } from "@/lib/format";
import { DATE_RANGES, type DateRange } from "@/lib/tables/activities";
import { type FilterCategory, FilterMenu } from "../ui/filter-menu";
import { SPORT_ICON } from "../ui/sport-icon";
import { useUrlState } from "./use-url-state";

const SPORTS: SportKey[] = ["run", "bike", "swim", "strength", "other"];
const WELLNESS = [
  { key: "daily", label: "Daily" },
  { key: "sleep", label: "Sleep" },
  { key: "hrv", label: "HRV & VO2 max" },
] as const;
const RANGE_SHORT: Record<DateRange, string> = { "4w": "4 weeks", "12w": "12 weeks", "1y": "1 year", all: "All time" };

export type DataView = "activities" | (typeof WELLNESS)[number]["key"] | "sync";

const pill = (active: boolean) =>
  cn(
    "flex h-8 shrink-0 items-center gap-1 rounded-full border px-3.5 text-[13px] whitespace-nowrap",
    active
      ? "border-border-strong bg-border-strong text-foreground"
      : "border-border text-muted hover:bg-hover hover:text-foreground",
  );

const sportsText = (sport: SportKey[]) => (sport.length === 0 ? "All" : sport.map((s) => sportLabel[s]).join(", "));

/**
 * Data tabs as separate pills (Linear-style). The active one reads out its filters:
 * "Training : Run, Bike : 4 weeks" · "Wellness : Sleep : 12 weeks" · "Sync history".
 */
export function DataChips({ current, range, sport = [] }: { current: DataView; range: DateRange; sport?: SportKey[] }) {
  const wellness = WELLNESS.find((w) => w.key === current);
  return (
    <nav aria-label="Data sets" className="flex flex-wrap items-center gap-1.5">
      <Link
        href="/data/activities"
        aria-current={current === "activities" ? "page" : undefined}
        className={pill(current === "activities")}
      >
        Training
        {current === "activities" && (
          <span className="max-w-64 truncate text-muted">
            : {sportsText(sport)} : {RANGE_SHORT[range]}
          </span>
        )}
      </Link>
      <Link
        href={`/data/wellness/${wellness?.key ?? "daily"}`}
        aria-current={wellness ? "page" : undefined}
        className={pill(Boolean(wellness))}
      >
        Wellness
        {wellness && (
          <span className="text-muted">
            : {wellness.label} : {RANGE_SHORT[range]}
          </span>
        )}
      </Link>
      <Link
        href="/data/sync-history"
        aria-current={current === "sync" ? "page" : undefined}
        className={pill(current === "sync")}
      >
        Sync history
      </Link>
    </nav>
  );
}

/** The Filter button for a data set: Sport + Range (Training) or View + Range (Wellness). */
export function DataFilters({
  current,
  range,
  sport = [],
}: {
  current: DataView;
  range: DateRange;
  sport?: SportKey[];
}) {
  const { update } = useUrlState();
  const router = useRouter();

  const rangeCategory: FilterCategory = {
    key: "range",
    label: "Range",
    icon: CalendarRange,
    multiple: false,
    selected: [range],
    summary: RANGE_SHORT[range],
    options: DATE_RANGES.map((r) => ({ value: r, label: RANGE_SHORT[r] })),
    onSelect: (r) => update({ range: r === "12w" ? null : r }, { resetPage: true }),
  };

  const categories: FilterCategory[] =
    current === "activities"
      ? [
          {
            key: "sport",
            label: "Sport",
            icon: Activity,
            multiple: true,
            selected: sport,
            summary: sportsText(sport),
            options: SPORTS.map((s) => ({ value: s, label: sportLabel[s], icon: SPORT_ICON[s] })),
            onSelect: (s) => {
              const key = s as SportKey;
              const next = sport.includes(key) ? sport.filter((x) => x !== key) : [...sport, key];
              update({ sport: next.length === SPORTS.length ? null : next.join(",") }, { resetPage: true });
            },
          },
          rangeCategory,
        ]
      : [
          {
            key: "view",
            label: "View",
            icon: LayoutList,
            multiple: false,
            selected: [current],
            summary: WELLNESS.find((w) => w.key === current)?.label,
            options: WELLNESS.map((w) => ({ value: w.key, label: w.label })),
            onSelect: (v) => router.push(`/data/wellness/${v}${range === "12w" ? "" : `?range=${range}`}`),
          },
          rangeCategory,
        ];

  return <FilterMenu categories={categories} active={sport.length > 0 || range !== "12w"} />;
}
