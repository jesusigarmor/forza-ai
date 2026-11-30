"use client";

import {
  Activity,
  BatteryCharging,
  BatteryFull,
  Bike,
  Brain,
  ChevronLeft,
  ChevronRight,
  Droplet,
  Flame,
  Footprints,
  Heart,
  HeartPulse,
  type LucideIcon,
  Moon,
  Star,
  Timer,
  Wind,
} from "lucide-react";
import { Fragment } from "react";
import { cn } from "@/lib/cn";
import { formatDay } from "@/lib/format";
import { PAGE_SIZE } from "@/lib/tables/activities";
import type { DailyGroup, DailyPrefs, DailyQuery, DailyRow, DailyTableKey } from "@/lib/tables/daily";
import { PageHeader } from "../ui/primitives";
import type { TableHeader } from "./activities-table";
import { DAILY_COLUMNS, GROUP_AVERAGES } from "./daily-columns";
import { DisplayMenu } from "./display-menu";
import { GroupRow, useCollapsedGroups } from "./group-row";
import { PropertyChip, PropertySlot, rowHeightClass } from "./list-parts";
import { useUrlState } from "./use-url-state";

/** How each property shows as a chip: an icon, or a short word when no icon says it clearly. */
const CHIP: Record<string, { icon?: LucideIcon; prefix?: string; width?: number; bare?: boolean }> = {
  steps: { icon: Footprints, width: 100 },
  restingHr: { icon: Heart, width: 72 },
  maxHr: { icon: HeartPulse, width: 96 },
  avgStress: { icon: Brain, width: 72 },
  bodyBatteryHigh: { icon: BatteryFull, width: 96 },
  bodyBatteryCharged: { icon: BatteryCharging, width: 100 },
  intensityVigorous: { icon: Timer, width: 104 },
  caloriesTotal: { icon: Flame, width: 88 },
  respirationAvg: { icon: Wind, width: 96 },
  spo2Avg: { icon: Droplet, width: 88 },
  sleepS: { icon: Moon, width: 92 },
  score: { icon: Star, width: 72 },
  stages: { bare: true, width: 128 },
  deepS: { prefix: "Deep", width: 104 },
  lightS: { prefix: "Light", width: 104 },
  remS: { prefix: "REM", width: 100 },
  awakeS: { prefix: "Awake", width: 104 },
  avgHr: { icon: HeartPulse, width: 72 },
  avgSpo2: { icon: Droplet, width: 88 },
  avgRespiration: { icon: Wind, width: 96 },
  lastNightAvg: { icon: Activity, width: 88 },
  status: { bare: true, width: 120 },
  baselineLow: { prefix: "Baseline", width: 140 },
  weeklyAvg: { prefix: "7-day", width: 104 },
  lastNight5MinHigh: { prefix: "High", width: 100 },
  vo2Generic: { icon: Footprints, prefix: "VO2", width: 100 },
  vo2Cycling: { icon: Bike, prefix: "VO2", width: 100 },
};

type Props = {
  header: TableHeader;
  tableKey: DailyTableKey;
  dayLabel: string;
  rows: DailyRow[];
  total: number;
  groups: DailyGroup[];
  grouped: boolean;
  query: DailyQuery;
  prefs: DailyPrefs;
  onSavePrefs: (prefs: DailyPrefs) => Promise<void>;
};

/** Day-based lists (daily summary, sleep, HRV & VO2 max), Linear-style: the day on the left, chips on the right. */
export function DailyTable({
  header,
  tableKey,
  dayLabel,
  rows,
  total,
  groups,
  grouped,
  query,
  prefs,
  onSavePrefs,
}: Props) {
  const { update, pending } = useUrlState();
  const all = DAILY_COLUMNS[tableKey];
  // Properties marked hiddenByDefault stay hidden until the user turns them on in Display.
  const hidden = prefs.hidden ?? all.filter((c) => c.hiddenByDefault).map((c) => c.id);
  const columns = all.filter((c) => !hidden.includes(c.id));
  const groupByKey = new Map(groups.map((g) => [g.key, g]));
  const { collapsed, toggle: toggleGroup } = useCollapsedGroups();
  const rowHeight = rowHeightClass(prefs.density);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const first = total ? (query.page - 1) * PAGE_SIZE + 1 : 0;
  const orderOptions = [
    { value: "day", label: dayLabel },
    ...all.filter((c) => c.id !== "stages" && c.id !== "status").map((c) => ({ value: c.id, label: c.label })),
  ];

  return (
    <div className={cn("flex min-w-0 flex-1 flex-col", pending && "opacity-70 transition-opacity")}>
      <PageHeader
        trail={header.trail}
        nav={header.nav}
        actions={
          <>
            {header.filters}
            <DisplayMenu
              columns={all.map((c) => ({ key: c.id, label: c.label }))}
              prefs={{ ...prefs, hidden }}
              onSave={onSavePrefs}
              ordering={{
                options: orderOptions,
                value: query.sort,
                dir: query.dir,
                onChange: (sort, dir) =>
                  update({ sort: sort === "day" ? null : sort, dir: dir === "desc" ? null : dir }, { resetPage: true }),
              }}
            />
          </>
        }
      />

      <div className="overflow-x-auto py-1">
        <div className="min-w-[640px] text-[13px]">
          {rows.map((row, i) => {
            const group = grouped && rows[i - 1]?.groupKey !== row.groupKey ? groupByKey.get(row.groupKey) : undefined;
            const averages = group
              ? GROUP_AVERAGES[tableKey]
                  .map(({ field, format }) => {
                    const v = group.averages[field];
                    return typeof v === "number" ? format(v) : null;
                  })
                  .filter(Boolean)
              : [];
            return (
              <Fragment key={row.day}>
                {group && (
                  <GroupRow
                    open={!collapsed.has(group.key)}
                    onToggle={() => toggleGroup(group.key)}
                    label={group.label}
                    count={group.count}
                    summary={averages.length ? averages.join(" · ") : undefined}
                  />
                )}
                {!collapsed.has(row.groupKey) && (
                  <div className="px-2">
                    <div className={cn(rowHeight, "flex items-center gap-3 rounded-lg px-3 hover:bg-[#161616]")}>
                      <span className="min-w-0 flex-1 truncate">{formatDay(row.day)}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        {columns.map((c) => {
                          const chip = CHIP[c.id] ?? {};
                          return chip.bare ? (
                            <PropertySlot key={c.id} width={chip.width} label={c.label}>
                              {c.cell(row)}
                            </PropertySlot>
                          ) : (
                            <PropertyChip
                              key={c.id}
                              icon={chip.icon}
                              prefix={chip.prefix}
                              label={c.label}
                              value={c.cell(row)}
                              width={chip.width}
                            />
                          );
                        })}
                      </span>
                    </div>
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>
        {rows.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted">No data in this range.</p>}
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-separator px-5 py-2.5 text-xs text-muted">
        <span className="tabular">
          {first}–{Math.min(query.page * PAGE_SIZE, total)} of {total}
        </span>
        {!grouped && prefs.group !== "none" && <span>Grouping applies when ordered by date</span>}
        <div className="flex-1" />
        <button
          type="button"
          aria-label="Previous page"
          disabled={query.page <= 1}
          onClick={() => update({ page: String(query.page - 1) })}
          className="grid size-7 place-items-center rounded-full border border-border hover:bg-hover disabled:opacity-40"
        >
          <ChevronLeft className="size-3.5" />
        </button>
        <span className="tabular">
          {query.page} / {pages}
        </span>
        <button
          type="button"
          aria-label="Next page"
          disabled={query.page >= pages}
          onClick={() => update({ page: String(query.page + 1) })}
          className="grid size-7 place-items-center rounded-full border border-border hover:bg-hover disabled:opacity-40"
        >
          <ChevronRight className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
