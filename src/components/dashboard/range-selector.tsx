"use client";

import { cn } from "@/lib/cn";
import { DASHBOARD_RANGES, type DashboardRange, RANGE_LABEL } from "@/lib/dashboard";
import { useUrlState } from "../data-table/use-url-state";

/** Time range pills. The choice goes in the URL and is remembered for the next visit. */
export function RangeSelector({
  value,
  onSave,
}: {
  value: DashboardRange;
  onSave: (range: DashboardRange) => Promise<void>;
}) {
  const { update, pending } = useUrlState();
  return (
    <fieldset
      aria-label="Time range"
      className={cn("flex gap-0.5 rounded-full border border-border bg-card p-[3px]", pending && "opacity-70")}
    >
      {DASHBOARD_RANGES.map((r) => (
        <button
          key={r}
          type="button"
          aria-pressed={value === r}
          onClick={() => {
            update({ range: r });
            void onSave(r);
          }}
          className={cn(
            "h-[26px] rounded-full px-3 text-xs",
            value === r ? "bg-border-strong text-foreground" : "text-muted hover:text-foreground",
          )}
        >
          {RANGE_LABEL[r]}
        </button>
      ))}
    </fieldset>
  );
}
