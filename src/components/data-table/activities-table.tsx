"use client";

import {
  ChartNoAxesColumn,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Gauge,
  Heart,
  type LucideIcon,
  Mountain,
  Route,
  Search,
  Zap,
} from "lucide-react";
import { Fragment, type ReactNode, useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import {
  formatDay,
  formatDistance,
  formatDuration,
  formatElevation,
  formatHours,
  formatNumber,
  formatPace,
  type SportKey,
  type Units,
} from "@/lib/format";
import {
  ACTIVITY_COLUMNS,
  ACTIVITY_SORTS,
  type ActivityQuery,
  type ActivityRowView,
  type GroupSummary,
  PAGE_SIZE,
} from "@/lib/tables/activities";
import { PageHeader, type TagTone } from "../ui/primitives";
import { SportIcon } from "../ui/sport-icon";
import { DisplayMenu, type DisplayPrefs } from "./display-menu";
import { GroupRow, useCollapsedGroups } from "./group-row";
import { PlainProperty, PropertyChip, rowHeightClass } from "./list-parts";
import { useUrlState } from "./use-url-state";

export const sportTone: Record<SportKey, TagTone> = {
  run: "run",
  bike: "bike",
  swim: "swim",
  strength: "strength",
  other: "neutral",
};

/** Page header content; the table adds its filters on the same row. */
export type TableHeader = { trail: string[]; nav?: React.ReactNode; filters?: React.ReactNode };

const SORT_LABEL: Record<(typeof ACTIVITY_SORTS)[number], string> = {
  date: "Date",
  distance: "Distance",
  duration: "Time",
  hr: "Avg HR",
  load: "Load",
};

/** Each property: where it builds (left of the name or right side), how it looks and its slot width. */
type Property = {
  key: string;
  side: "left" | "right";
  label: string;
  icon?: LucideIcon;
  width: number;
  plain?: boolean;
  value: (r: ActivityRowView, units: Units) => ReactNode;
};

const PROPERTIES: Property[] = [
  { key: "date", side: "left", label: "Date", plain: true, width: 84, value: (r) => formatDay(r.localDate) },
  {
    key: "distance",
    side: "right",
    label: "Distance",
    icon: Route,
    width: 104,
    value: (r, u) => (r.sport === "strength" ? null : formatDistance(r.distanceM, u, r.sport)),
  },
  { key: "duration", side: "right", label: "Time", icon: Clock, width: 92, value: (r) => formatDuration(r.durationS) },
  {
    key: "pace",
    side: "right",
    label: "Pace / speed",
    icon: Gauge,
    width: 112,
    value: (r, u) => (r.sport === "strength" ? null : formatPace(r.sport, r.distanceM, r.movingS ?? r.durationS, u)),
  },
  { key: "hr", side: "right", label: "Avg HR", icon: Heart, width: 72, value: (r) => formatNumber(r.avgHr) },
  {
    key: "load",
    side: "right",
    label: "Load",
    icon: ChartNoAxesColumn,
    width: 72,
    value: (r) => formatNumber(r.trainingLoad),
  },
  {
    key: "te",
    side: "right",
    label: "Training effect",
    icon: Zap,
    width: 96,
    value: (r) => (r.aerobicTe == null ? null : `${formatNumber(r.aerobicTe, 1)} / ${formatNumber(r.anaerobicTe, 1)}`),
  },
  {
    key: "elevation",
    side: "right",
    label: "Elevation",
    icon: Mountain,
    width: 88,
    value: (r, u) => formatElevation(r.elevationGainM, u),
  },
  { key: "calories", side: "right", label: "Calories", icon: Flame, width: 84, value: (r) => formatNumber(r.calories) },
];

type Props = {
  header: TableHeader;
  rows: ActivityRowView[];
  total: number;
  groups: GroupSummary[];
  grouped: boolean;
  query: ActivityQuery;
  prefs: DisplayPrefs;
  units: Units;
  onSavePrefs: (prefs: DisplayPrefs) => Promise<void>;
};

/** Activities as a Linear-style list: date and name on the left, properties as chips on the right. */
export function ActivitiesTable({ header, rows, total, groups, grouped, query, prefs, units, onSavePrefs }: Props) {
  const { update, pending } = useUrlState();
  const [search, setSearch] = useState(query.q);

  // Debounced search → URL
  useEffect(() => {
    if (search === query.q) return;
    const t = setTimeout(() => update({ q: search }, { resetPage: true }), 300);
    return () => clearTimeout(t);
  }, [search, query.q, update]);

  // Keyboard: j/k or ↑/↓ move the selection, Esc closes the panel (ignored while typing).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable]")) return;
      const index = rows.findIndex((r) => r.id === query.selected);
      if (e.key === "Escape" && query.selected) update({ selected: null });
      const step = e.key === "ArrowDown" || e.key === "j" ? 1 : e.key === "ArrowUp" || e.key === "k" ? -1 : 0;
      if (!step || !rows.length) return;
      e.preventDefault();
      const next = rows[Math.min(Math.max(index + step, 0), rows.length - 1)] ?? rows[0];
      if (next) update({ selected: String(next.id) });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rows, query.selected, update]);

  const groupByKey = new Map(groups.map((g) => [g.key, g]));
  const { collapsed, toggle: toggleGroup } = useCollapsedGroups();
  const visible = PROPERTIES.filter((p) => !prefs.hidden.includes(p.key));
  const left = visible.filter((p) => p.side === "left");
  const right = visible.filter((p) => p.side === "right");
  const rowHeight = rowHeightClass(prefs.density);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const first = total ? (query.page - 1) * PAGE_SIZE + 1 : 0;

  const renderProperty = (p: Property, r: ActivityRowView) =>
    p.plain ? (
      <PlainProperty key={p.key} label={p.label} value={p.value(r, units)} width={p.width} align="start" />
    ) : (
      <PropertyChip key={p.key} icon={p.icon} label={p.label} value={p.value(r, units)} width={p.width} />
    );

  return (
    <div className={cn("flex min-w-0 flex-1 flex-col", pending && "opacity-70 transition-opacity")}>
      <PageHeader
        trail={header.trail}
        nav={header.nav}
        actions={
          <>
            {header.filters}
            <DisplayMenu
              columns={ACTIVITY_COLUMNS}
              prefs={prefs}
              onSave={onSavePrefs}
              ordering={{
                options: ACTIVITY_SORTS.map((s) => ({ value: s, label: SORT_LABEL[s] })),
                value: query.sort,
                dir: query.dir,
                onChange: (sort, dir) =>
                  update(
                    { sort: sort === "date" ? null : sort, dir: dir === "desc" ? null : dir },
                    { resetPage: true },
                  ),
              }}
            />
            <label htmlFor="activity-search" className="relative inline-flex items-center">
              <span className="sr-only">Search activities</span>
              <Search className="pointer-events-none absolute left-2.5 size-3.5 text-subtle" />
              <input
                id="activity-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name"
                className="h-8 w-48 rounded-full border border-border bg-card pr-3 pl-8 text-xs placeholder:text-subtle"
              />
            </label>
          </>
        }
      />

      <div className="overflow-x-auto py-1">
        <div className="min-w-[640px] text-[13px]">
          {rows.map((row, i) => {
            const group = grouped && rows[i - 1]?.groupKey !== row.groupKey ? groupByKey.get(row.groupKey) : undefined;
            const selected = row.id === query.selected;
            return (
              <Fragment key={row.id}>
                {group && (
                  <GroupRow
                    open={!collapsed.has(group.key)}
                    onToggle={() => toggleGroup(group.key)}
                    label={group.label}
                    count={group.count}
                    summary={`${formatDistance(group.distanceM, units)} · ${formatHours(group.durationS)} · load ${Math.round(group.load)}`}
                  />
                )}
                {!collapsed.has(row.groupKey) && (
                  <div className="px-2">
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => update({ selected: selected ? null : String(row.id) })}
                      className={cn(
                        rowHeight,
                        "flex w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-[#161616]",
                        selected && "bg-[#1a1a1a] hover:bg-[#1a1a1a]",
                      )}
                    >
                      {left.map((p) => renderProperty(p, row))}
                      <SportIcon sport={row.sport} />
                      <span className="min-w-0 flex-1 truncate">{row.name ?? "Untitled"}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        {right.map((p) => renderProperty(p, row))}
                      </span>
                    </button>
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>
        {rows.length === 0 && (
          <p className="px-5 py-10 text-center text-sm text-muted">No activities match these filters.</p>
        )}
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-separator px-5 py-2.5 text-xs text-muted">
        <span className="tabular">
          {first}–{Math.min(query.page * PAGE_SIZE, total)} of {total}
        </span>
        <span className="hidden sm:inline">↑↓ or j/k to move · Esc to close</span>
        {!grouped && prefs.group !== "none" && query.sort !== "date" && (
          <span>Grouping applies when ordered by date</span>
        )}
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
