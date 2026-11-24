"use client";

import { type ColumnDef, flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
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
  sportLabel,
  type Units,
} from "@/lib/format";
import { METRIC_HELP } from "@/lib/metric-help";
import {
  ACTIVITY_COLUMNS,
  type ActivityQuery,
  type ActivityRowView,
  type ActivitySort,
  DATE_RANGES,
  type GroupSummary,
  PAGE_SIZE,
} from "@/lib/tables/activities";
import { InfoTip } from "../ui/info-tip";
import { Tag, type TagTone } from "../ui/primitives";
import { Select } from "../ui/select";
import { DisplayMenu, type DisplayPrefs } from "./display-menu";
import { useUrlState } from "./use-url-state";

const SPORTS: SportKey[] = ["run", "bike", "swim", "strength", "other"];
const RANGE_LABEL: Record<(typeof DATE_RANGES)[number], string> = {
  "4w": "Last 4 weeks",
  "12w": "Last 12 weeks",
  "1y": "Last year",
  all: "All time",
};
export const sportTone: Record<SportKey, TagTone> = {
  run: "run",
  bike: "bike",
  swim: "swim",
  strength: "strength",
  other: "neutral",
};

// Static class names so Tailwind generates them.
const sportDot: Record<SportKey, string> = {
  run: "bg-run",
  bike: "bg-bike",
  swim: "bg-swim",
  strength: "bg-strength",
  other: "bg-subtle",
};

const sortable: Partial<Record<string, ActivitySort>> = {
  date: "date",
  distance: "distance",
  duration: "duration",
  hr: "hr",
  load: "load",
};

type Props = {
  rows: ActivityRowView[];
  total: number;
  groups: GroupSummary[];
  grouped: boolean;
  query: ActivityQuery;
  prefs: DisplayPrefs;
  units: Units;
  onSavePrefs: (prefs: DisplayPrefs) => Promise<void>;
};

export function ActivitiesTable({ rows, total, groups, grouped, query, prefs, units, onSavePrefs }: Props) {
  const { update, pending } = useUrlState();
  const [search, setSearch] = useState(query.q);

  // Debounced search → URL
  useEffect(() => {
    if (search === query.q) return;
    const t = setTimeout(() => update({ q: search }, { resetPage: true }), 300);
    return () => clearTimeout(t);
  }, [search, query.q, update]);

  const columns = useMemo<ColumnDef<ActivityRowView>[]>(
    () => [
      {
        id: "activity",
        header: "Activity",
        cell: ({ row }) => (
          <span className="flex min-w-0 items-center gap-2.5">
            <Tag tone={sportTone[row.original.sport]}>{sportLabel[row.original.sport]}</Tag>
            <span className="truncate">{row.original.name ?? "Untitled"}</span>
          </span>
        ),
      },
      {
        id: "date",
        header: "Date",
        cell: ({ row }) => <span className="text-muted">{formatDay(row.original.localDate)}</span>,
      },
      {
        id: "distance",
        header: "Distance",
        meta: { numeric: true },
        cell: ({ row }) => formatDistance(row.original.distanceM, units, row.original.sport),
      },
      {
        id: "duration",
        header: "Time",
        meta: { numeric: true },
        cell: ({ row }) => formatDuration(row.original.durationS),
      },
      {
        id: "pace",
        header: "Pace / speed",
        meta: { numeric: true },
        cell: ({ row }) =>
          row.original.sport === "strength"
            ? "—"
            : formatPace(
                row.original.sport,
                row.original.distanceM,
                row.original.movingS ?? row.original.durationS,
                units,
              ),
      },
      { id: "hr", header: "Avg HR", meta: { numeric: true }, cell: ({ row }) => formatNumber(row.original.avgHr) },
      {
        id: "load",
        header: "Load",
        meta: { numeric: true },
        cell: ({ row }) => formatNumber(row.original.trainingLoad),
      },
      {
        id: "te",
        header: "TE aer / ana",
        meta: { numeric: true },
        cell: ({ row }) =>
          row.original.aerobicTe == null
            ? "—"
            : `${formatNumber(row.original.aerobicTe, 1)} / ${formatNumber(row.original.anaerobicTe, 1)}`,
      },
      {
        id: "elevation",
        header: "Elevation",
        meta: { numeric: true },
        cell: ({ row }) => formatElevation(row.original.elevationGainM, units),
      },
      {
        id: "calories",
        header: "Calories",
        meta: { numeric: true },
        cell: ({ row }) => formatNumber(row.original.calories),
      },
    ],
    [units],
  );

  const columnVisibility = Object.fromEntries(prefs.hidden.map((k) => [k, false]));
  const table = useReactTable({
    data: rows,
    columns,
    state: { columnVisibility },
    getCoreRowModel: getCoreRowModel(),
    getRowId: (r) => String(r.id),
    manualSorting: true,
    manualPagination: true,
  });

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
  const visibleCount = table.getVisibleLeafColumns().length;
  const rowHeight = prefs.density === "compact" ? "h-[38px]" : "h-12";
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const first = total ? (query.page - 1) * PAGE_SIZE + 1 : 0;

  function toggleSport(sport: SportKey) {
    const next = query.sport.includes(sport) ? query.sport.filter((s) => s !== sport) : [...query.sport, sport];
    update({ sport: next.join(",") }, { resetPage: true });
  }

  function sortBy(key: ActivitySort) {
    const dir = query.sort === key && query.dir === "desc" ? "asc" : "desc";
    update(
      { sort: key === "date" && dir === "desc" ? null : key, dir: dir === "desc" ? null : dir },
      { resetPage: true },
    );
  }

  return (
    <div className={cn("flex min-w-0 flex-1 flex-col", pending && "opacity-70 transition-opacity")}>
      <div className="flex flex-wrap items-center gap-2 border-b border-separator px-5 py-2.5">
        <div className="flex flex-wrap gap-1">
          {SPORTS.map((s) => {
            const on = query.sport.includes(s);
            return (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                onClick={() => toggleSport(s)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs",
                  on
                    ? "border-border-strong bg-border-strong text-foreground"
                    : "border-border text-muted hover:text-foreground",
                )}
              >
                <span className={cn("size-[7px] rounded-full", sportDot[s])} />
                {sportLabel[s]}
              </button>
            );
          })}
        </div>
        <Select
          size="sm"
          aria-label="Date range"
          value={query.range}
          onValueChange={(range) => update({ range: range === "12w" ? null : range }, { resetPage: true })}
          options={DATE_RANGES.map((r) => ({ value: r, label: RANGE_LABEL[r] }))}
        />
        <div className="flex-1" />
        <label htmlFor="activity-search" className="relative inline-flex items-center">
          <span className="sr-only">Search activities</span>
          <Search className="pointer-events-none absolute left-2.5 size-3.5 text-subtle" />
          <input
            id="activity-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name"
            className="h-7 w-44 rounded-full border border-border bg-card pr-3 pl-8 text-xs placeholder:text-subtle"
          />
        </label>
        <DisplayMenu columns={ACTIVITY_COLUMNS} prefs={prefs} onSave={onSavePrefs} />
      </div>

      <div className="overflow-x-auto">
        <table className="tabular w-full border-collapse text-[13px]">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="text-left text-xs text-subtle">
                {hg.headers.map((header) => {
                  const numeric = (header.column.columnDef.meta as { numeric?: boolean } | undefined)?.numeric;
                  const sortKey = sortable[header.column.id];
                  const active = sortKey && query.sort === sortKey;
                  const title = String(header.column.columnDef.header ?? "");
                  const help = METRIC_HELP[title];
                  return (
                    <th
                      key={header.id}
                      className={cn("h-9 px-3.5 font-medium whitespace-nowrap", numeric && "text-right")}
                    >
                      <span className={cn("inline-flex items-center gap-1", numeric && "flex-row-reverse")}>
                        {help && <InfoTip label={title} text={help} side="bottom" align={numeric ? "end" : "start"} />}
                        {sortKey ? (
                          <button
                            type="button"
                            onClick={() => sortBy(sortKey)}
                            className={cn(
                              "inline-flex items-center gap-1 hover:text-foreground",
                              active && "text-foreground",
                            )}
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {active &&
                              (query.dir === "desc" ? (
                                <ArrowDown className="size-3" />
                              ) : (
                                <ArrowUp className="size-3" />
                              ))}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </span>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row, i) => {
              const previous = rows[i - 1];
              const group =
                grouped && previous?.groupKey !== row.original.groupKey
                  ? groupByKey.get(row.original.groupKey)
                  : undefined;
              const selected = row.original.id === query.selected;
              return (
                <Fragment key={row.id}>
                  {group && (
                    <tr className="bg-[#111] text-xs text-muted">
                      <td colSpan={visibleCount} className="h-9 border-t border-separator px-3.5">
                        <span className="text-foreground">{group.label}</span> · {group.count}{" "}
                        {group.count === 1 ? "activity" : "activities"} · {formatDistance(group.distanceM, units)} ·{" "}
                        {formatHours(group.durationS)} · load {Math.round(group.load)}
                      </td>
                    </tr>
                  )}
                  <tr
                    aria-selected={selected}
                    onClick={() => update({ selected: selected ? null : String(row.original.id) })}
                    className={cn(
                      "cursor-pointer border-t border-[#1c1c1c] hover:bg-[#121212]",
                      selected && "bg-card shadow-[inset_2px_0_0_#fafafa]",
                    )}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const numeric = (cell.column.columnDef.meta as { numeric?: boolean } | undefined)?.numeric;
                      return (
                        <td
                          key={cell.id}
                          className={cn(
                            rowHeight,
                            "px-3.5 whitespace-nowrap",
                            numeric && "text-right",
                            cell.column.id === "activity" && "max-w-72",
                          )}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      );
                    })}
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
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
          <span>Grouping applies when sorted by date</span>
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
