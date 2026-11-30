"use client";

import { useCallback, useState } from "react";
import { cn } from "@/lib/cn";

/** Which groups are folded (client state; all open on load). */
export function useCollapsedGroups() {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const toggle = useCallback(
    (key: string) =>
      setCollapsed((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      }),
    [],
  );
  return { collapsed, toggle };
}

/** Linear-style group header: a rounded bar with a caret that folds the group, its count and a summary. */
export function GroupRow({
  open,
  onToggle,
  label,
  count,
  summary,
}: {
  open: boolean;
  onToggle: () => void;
  label: string;
  count: number;
  summary?: string;
}) {
  return (
    <div className="px-2 pt-1.5 pb-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex h-9 w-full items-center gap-2.5 rounded-lg bg-[#161616] px-3 text-left text-xs hover:bg-[#1c1c1c]"
      >
        <svg
          viewBox="0 0 10 10"
          className={cn("size-2.5 shrink-0 fill-subtle transition-transform", open && "rotate-90")}
          aria-hidden="true"
        >
          <path d="M3 1.5 7.5 5 3 8.5z" />
        </svg>
        <span className="text-[13px] text-foreground">{label}</span>
        <span className="tabular text-subtle">{count}</span>
        {summary && <span className="tabular truncate text-muted">· {summary}</span>}
      </button>
    </div>
  );
}
