"use client";

import { ArrowDownWideNarrow, ArrowUpNarrowWide, SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import { Checkbox } from "../ui/checkbox";
import { IconButton } from "../ui/icon-button";
import { Select } from "../ui/select";

export type DisplayPrefs = {
  hidden: string[];
  group: "week" | "month" | "none";
  density: "compact" | "comfortable";
};

/** Sort order for list views without column headers (Linear's "Ordering"). */
export type Ordering = {
  options: Array<{ value: string; label: string }>;
  value: string;
  dir: "asc" | "desc";
  onChange: (value: string, dir: "asc" | "desc") => void;
};

/** "Display" popover: ordering, grouping, density and visible properties. Saved per user and per table. */
export function DisplayMenu({
  columns,
  prefs,
  onSave,
  ordering,
}: {
  columns: ReadonlyArray<{ key: string; label: string }>;
  prefs: DisplayPrefs;
  onSave: (prefs: DisplayPrefs) => Promise<void>;
  ordering?: Ordering;
}) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState(prefs);
  const [, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => setState(prefs), [prefs]);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function change(next: DisplayPrefs) {
    setState(next);
    startTransition(() => onSave(next));
  }

  return (
    <div ref={ref} className="relative">
      <IconButton label="Display" aria-expanded={open} active={open} onClick={() => setOpen((v) => !v)}>
        <SlidersHorizontal className="size-4" aria-hidden="true" />
      </IconButton>
      {open && (
        <div className="absolute top-10 right-0 z-30 flex w-64 flex-col gap-3 rounded-[14px] border border-border-strong bg-card p-3 shadow-[0_20px_50px_rgba(0,0,0,.6)]">
          {ordering && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs text-subtle">Ordering</span>
              <div className="flex items-center gap-1.5">
                <Select
                  size="sm"
                  aria-label="Order by"
                  className="flex-1"
                  value={ordering.value}
                  options={ordering.options}
                  onValueChange={(v) => ordering.onChange(v, ordering.dir)}
                />
                <IconButton
                  label={ordering.dir === "desc" ? "Descending" : "Ascending"}
                  className="size-7"
                  onClick={() => ordering.onChange(ordering.value, ordering.dir === "desc" ? "asc" : "desc")}
                >
                  {ordering.dir === "desc" ? (
                    <ArrowDownWideNarrow className="size-3.5" aria-hidden="true" />
                  ) : (
                    <ArrowUpNarrowWide className="size-3.5" aria-hidden="true" />
                  )}
                </IconButton>
              </div>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-subtle">Group by</span>
            <div className="flex gap-1 rounded-full bg-inner p-1">
              {(["week", "month", "none"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => change({ ...state, group: g })}
                  className={cn(
                    "h-7 flex-1 rounded-full text-xs capitalize",
                    state.group === g ? "bg-border-strong text-foreground" : "text-muted hover:text-foreground",
                  )}
                >
                  {g === "none" ? "None" : g}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-subtle">Density</span>
            <div className="flex gap-1 rounded-full bg-inner p-1">
              {(["compact", "comfortable"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => change({ ...state, density: d })}
                  className={cn(
                    "h-7 flex-1 rounded-full text-xs capitalize",
                    state.density === d ? "bg-border-strong text-foreground" : "text-muted hover:text-foreground",
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-subtle">Properties</span>
            {columns.map((c) => {
              const visible = !state.hidden.includes(c.key);
              return (
                <label
                  key={c.key}
                  htmlFor={`col-${c.key}`}
                  className="flex h-7 items-center gap-2 rounded-md px-1 text-[13px] hover:bg-inner"
                >
                  <Checkbox
                    id={`col-${c.key}`}
                    checked={visible}
                    onChange={() =>
                      change({
                        ...state,
                        hidden: visible ? [...state.hidden, c.key] : state.hidden.filter((k) => k !== c.key),
                      })
                    }
                  />
                  {c.label}
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
