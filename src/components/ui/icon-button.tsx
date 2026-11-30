import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Round icon-only button (Linear-style). The label goes in aria-label and the hover tooltip. */
export function IconButton({
  label,
  active,
  className,
  children,
  ...props
}: ComponentProps<"button"> & { label: string; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "relative inline-grid size-8 shrink-0 place-items-center rounded-full border border-border text-muted hover:bg-hover hover:text-foreground",
        active && "border-border-strong bg-hover text-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
