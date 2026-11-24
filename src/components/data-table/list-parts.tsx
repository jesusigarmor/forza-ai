import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { HoverHint } from "../ui/hover-hint";

/**
 * Linear-style list rows: no header row; the name on the left, properties as icon chips that
 * build out from the right. Each property sits in a fixed-width slot so rows line up.
 */

export const rowHeightClass = (density: "compact" | "comfortable") => (density === "compact" ? "h-10" : "h-12");

/** Property chip: icon (or a short prefix) + value. Empty values keep the slot so columns stay aligned. */
export function PropertyChip({
  icon: Icon,
  prefix,
  label,
  value,
  width = 96,
}: {
  icon?: LucideIcon;
  prefix?: string;
  /** Short name shown on hover, e.g. "Avg HR" */
  label: string;
  value: ReactNode;
  width?: number;
}) {
  const empty = value == null || value === "" || value === "—";
  return (
    <span className="flex shrink-0 justify-end" style={{ width }}>
      {!empty && (
        <HoverHint label={label} className="inline-flex max-w-full">
          <span className="tabular inline-flex h-6 max-w-full items-center gap-1.5 truncate rounded-full border border-border px-2 text-xs text-[#d4d4d4]">
            {Icon && <Icon className="size-3.5 shrink-0 text-muted" aria-hidden="true" />}
            {prefix && <span className="text-muted">{prefix}</span>}
            <span className="sr-only">{label}: </span>
            {value}
          </span>
        </HoverHint>
      )}
    </span>
  );
}

/** Plain property (dates, like Linear): muted text in a fixed slot. */
export function PlainProperty({
  value,
  label,
  width = 88,
  align = "end",
}: {
  value: ReactNode;
  label: string;
  width?: number;
  align?: "start" | "end";
}) {
  return (
    <span
      className={cn("tabular flex shrink-0 text-xs text-muted", align === "end" ? "justify-end" : "justify-start")}
      style={{ width }}
    >
      <HoverHint label={label}>
        <span className="sr-only">{label}: </span>
        {value}
      </HoverHint>
    </span>
  );
}

/** Bare slot for a property that renders its own element (a status tag, the sleep stages bar). */
export function PropertySlot({ children, width = 96, label }: { children: ReactNode; width?: number; label: string }) {
  return (
    <span className="flex shrink-0 items-center justify-end" style={{ width }}>
      <HoverHint label={label} className="inline-flex">
        {children}
      </HoverHint>
    </span>
  );
}
