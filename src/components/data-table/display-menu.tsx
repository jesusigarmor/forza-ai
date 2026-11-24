"use client";

import { SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { cn } from "@/lib/cn";

export type DisplayPrefs = {
  hidden: string[];
  group: "week" | "month" | "none";
  density: "compact" | "comfortable";
};

const pill =
  "inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs hover:bg-hover";

/** "Display" popover: visible columns, grouping and density. Saved per user and per table. */
export function DisplayMenu({
  columns,
  prefs,
  onSave,
}: {
  columns: ReadonlyArray<{ key: string; label: string }>;
  prefs: DisplayPrefs;
  onSave: (prefs: DisplayPrefs) => Promise<void>;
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
      <button type="button" aria-expanded={open} className={pill} onClick={() => setOpen((v) => !v)}>
        <SlidersHorizontal className="size-3.5" />
        Display
      </button>
      {open && (
        <div className="absolute top-9 right-0 z-30 flex w-64 flex-col gap-3 rounded-[14px] border border-border-strong bg-card p-3 shadow-[0_20px_50px_rgba(0,0,0,.6)]">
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
            <span className="text-xs text-subtle">Columns</span>
            {columns.map((c) => {
              const visible = !state.hidden.includes(c.key);
              return (
                <label
                  key={c.key}
                  htmlFor={`col-${c.key}`}
                  className="flex h-7 items-center gap-2 rounded-md px-1 text-[13px] hover:bg-inner"
                >
                  <input
                    id={`col-${c.key}`}
                    type="checkbox"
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
