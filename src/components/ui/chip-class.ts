import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ViewChip = {
  key: string;
  label: string;
  href: string;
  /** Shown before the label */
  icon?: ReactNode;
  /** Filters read out after the label when active, e.g. "4 weeks" */
  detail?: string;
};

/** Shared look of a view chip (plain module so both server and client chips can use it). */
export const chipClass = (active: boolean) =>
  cn(
    "flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] whitespace-nowrap",
    active
      ? "border-border-strong bg-border-strong text-foreground"
      : "border-border text-muted hover:bg-hover hover:text-foreground",
  );
