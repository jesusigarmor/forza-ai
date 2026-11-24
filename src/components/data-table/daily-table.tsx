"use client";

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from "lucide-react";
import { Fragment } from "react";
import { cn } from "@/lib/cn";
import { formatDay } from "@/lib/format";
import { METRIC_HELP } from "@/lib/metric-help";
import { DATE_RANGES, PAGE_SIZE } from "@/lib/tables/activities";
import type { DailyGroup, DailyPrefs, DailyQuery, DailyRow, DailyTableKey } from "@/lib/tables/daily";
import { InfoTip } from "../ui/info-tip";
import { Select } from "../ui/select";
import { DAILY_COLUMNS, DAILY_HELP, GROUP_AVERAGES } from "./daily-columns";
import { DisplayMenu } from "./display-menu";
import { useUrlState } from "./use-url-state";

const RANGE_LABEL: Record<(typeof DATE_RANGES)[number], string> = {
  "4w": "Last 4 weeks",
  "12w": "Last 12 weeks",
  "1y": "Last year",
  all: "All time",
};

type Props = {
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

/** Day-based table (daily summary, sleep, HRV & VO2 max): one row per day, grouped by week or month. */
export function DailyTable({ tableKey, dayLabel, rows, total, groups, grouped, query, prefs, onSavePrefs }: Props) {
  const { update, pending } = useUrlState();
  const all = DAILY_COLUMNS[tableKey];
  // Columns marked hiddenByDefault stay hidden until the user turns them on in Display.
  const hidden = prefs.hidden ?? all.filter((c) => c.hiddenByDefault).map((c) => c.id);
  const columns = all.filter((c) => !hidden.includes(c.id));
  const groupByKey = new Map(groups.map((g) => [g.key, g]));
  const rowHeight = prefs.density === "compact" ? "h-[38px]" : "h-12";
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const first = total ? (query.page - 1) * PAGE_SIZE + 1 : 0;

  function sortBy(id: string) {
    const dir = query.sort === id && query.dir === "desc" ? "asc" : "desc";
    update({ sort: id === "day" && dir === "desc" ? null : id, dir: dir === "desc" ? null : dir }, { resetPage: true });
  }

  const sortableIds = new Set(["day", ...all.filter((c) => c.id !== "stages").map((c) => c.id)]);
  const headers = [{ id: "day", label: dayLabel, numeric: false }, ...columns];

  return (
    <div className={cn("flex min-w-0 flex-1 flex-col", pending && "opacity-70 transition-opacity")}>
      <div className="flex flex-wrap items-center gap-2 border-b border-separator px-5 py-2.5">
        <Select
          size="sm"
          aria-label="Date range"
          value={query.range}
          onValueChange={(r) => update({ range: r === "12w" ? null : r }, { resetPage: true })}
          options={DATE_RANGES.map((r) => ({ value: r, label: RANGE_LABEL[r] }))}
        />
        <div className="flex-1" />
        <DisplayMenu
          columns={all.map((c) => ({ key: c.id, label: c.label }))}
          prefs={{ ...prefs, hidden }}
          onSave={onSavePrefs}
        />
      </div>

      <div className="overflow-x-auto">
        <table className="tabular w-full border-collapse text-[13px]">
          <thead>
            <tr className="text-left text-xs text-subtle">
              {headers.map((h) => {
                const active = query.sort === h.id;
                const help = DAILY_HELP[tableKey][h.id] ?? METRIC_HELP[h.label];
                return (
                  <th key={h.id} className={cn("h-9 px-3.5 font-medium whitespace-nowrap", h.numeric && "text-right")}>
                    <span className={cn("inline-flex items-center gap-1", h.numeric && "flex-row-reverse")}>
                      {help && (
                        <InfoTip label={h.label} text={help} side="bottom" align={h.numeric ? "end" : "start"} />
                      )}
                      {sortableIds.has(h.id) ? (
                        <button
                          type="button"
                          onClick={() => sortBy(h.id)}
                          className={cn(
                            "inline-flex items-center gap-1 hover:text-foreground",
                            active && "text-foreground",
                          )}
                        >
                          {h.label}
                          {active &&
                            (query.dir === "desc" ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
                        </button>
                      ) : (
                        h.label
                      )}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const group =
                grouped && rows[i - 1]?.groupKey !== row.groupKey ? groupByKey.get(row.groupKey) : undefined;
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
                    <tr className="bg-[#111] text-xs text-muted">
                      <td colSpan={headers.length} className="h-9 border-t border-separator px-3.5">
                        <span className="text-foreground">{group.label}</span> · {group.count} days
                        {averages.length ? ` · ${averages.join(" · ")}` : ""}
                      </td>
                    </tr>
                  )}
                  <tr className="border-t border-[#1c1c1c] hover:bg-[#121212]">
                    <td className={cn(rowHeight, "px-3.5 whitespace-nowrap text-muted")}>{formatDay(row.day)}</td>
                    {columns.map((c) => (
                      <td key={c.id} className={cn(rowHeight, "px-3.5 whitespace-nowrap", c.numeric && "text-right")}>
                        {c.cell(row)}
                      </td>
                    ))}
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="px-5 py-10 text-center text-sm text-muted">No data in this range.</p>}
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-separator px-5 py-2.5 text-xs text-muted">
        <span className="tabular">
          {first}–{Math.min(query.page * PAGE_SIZE, total)} of {total}
        </span>
        {!grouped && prefs.group !== "none" && <span>Grouping applies when sorted by date</span>}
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
