"use client";

import { CalendarRange, Trophy } from "lucide-react";
import { DASHBOARD_RANGES, type DashboardRange, RANGE_SHORT } from "@/lib/dashboard";
import { useUrlState } from "../data-table/use-url-state";
import { FilterMenu } from "../ui/filter-menu";

/**
 * Dashboard Filter button, the same flow as Data's: Range for General / Training / Health,
 * Period for Trophies. The range is also remembered for the next visit.
 */
export function DashboardFilters({
  view,
  range,
  period,
  onSaveRange,
}: {
  view: string;
  range: DashboardRange;
  period: "all" | "year";
  onSaveRange: (range: DashboardRange) => Promise<void>;
}) {
  const { update } = useUrlState();

  if (view === "trophies") {
    return (
      <FilterMenu
        active={period === "year"}
        categories={[
          {
            key: "period",
            label: "Period",
            icon: Trophy,
            multiple: false,
            selected: [period],
            summary: period === "year" ? "This year" : "All time",
            options: [
              { value: "all", label: "All time" },
              { value: "year", label: "This year" },
            ],
            onSelect: (p) => update({ period: p === "all" ? null : p }),
          },
        ]}
      />
    );
  }

  return (
    <FilterMenu
      active={range !== "4w"}
      categories={[
        {
          key: "range",
          label: "Range",
          icon: CalendarRange,
          multiple: false,
          selected: [range],
          summary: RANGE_SHORT[range],
          options: DASHBOARD_RANGES.map((r) => ({ value: r, label: RANGE_SHORT[r] })),
          onSelect: (r) => {
            update({ range: r });
            void onSaveRange(r as DashboardRange);
          },
        },
      ]}
    />
  );
}
