"use client";

import { ChevronRight, ListFilter, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { CheckboxMark } from "./checkbox";
import { IconButton } from "./icon-button";

export type FilterOption = { value: string; label: string; icon?: LucideIcon };
export type FilterCategory = {
  key: string;
  label: string;
  icon: LucideIcon;
  options: FilterOption[];
  selected: string[];
  /** true: checkboxes (several at once); false: pick one */
  multiple: boolean;
  onSelect: (value: string) => void;
  /** Short state shown next to the category, e.g. "Run, Bike" or "4 weeks" */
  summary?: string;
};

const panel = "flex flex-col rounded-[14px] border border-border-strong bg-card shadow-[0_20px_50px_rgba(0,0,0,.6)]";
const row =
  "flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[13px] whitespace-nowrap text-[#d4d4d4] hover:bg-border hover:text-foreground";

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || (t as HTMLElement | null)?.isContentEditable;

/**
 * Linear-style filter: an icon button (shortcut F) opening the categories;
 * each category opens a submenu to the side with checkboxes.
 */
export function FilterMenu({ categories, active }: { categories: FilterCategory[]; active?: boolean }) {
  const [open, setOpen] = useState(false);
  const [sub, setSub] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    setSub(null);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(e.target)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => !rootRef.current?.contains(e.target as Node) && close();
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open, close]);

  return (
    <div ref={rootRef} className="relative inline-flex">
      <IconButton
        label="Filter (F)"
        aria-haspopup="menu"
        aria-expanded={open}
        active={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <ListFilter className="size-4" aria-hidden="true" />
        {active && <span aria-hidden="true" className="absolute top-1 right-1 size-1.5 rounded-full bg-foreground" />}
      </IconButton>

      {open && (
        <div role="menu" aria-label="Filters" className={cn(panel, "absolute top-[calc(100%+8px)] right-0 z-40 w-64")}>
          <div className="flex flex-col gap-px p-1.5">
            {categories.map((c) => {
              const isOpen = sub === c.key;
              return (
                <div key={c.key} className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                    onClick={() => setSub(isOpen ? null : c.key)}
                    onMouseEnter={() => setSub(c.key)}
                    onFocus={() => setSub(c.key)}
                    className={cn(row, isOpen && "bg-border text-foreground")}
                  >
                    <c.icon className="size-4 text-muted" aria-hidden="true" />
                    <span className="flex-1">{c.label}</span>
                    {c.summary && <span className="max-w-24 truncate text-xs text-subtle">{c.summary}</span>}
                    <ChevronRight className="size-3.5 text-subtle" aria-hidden="true" />
                  </button>
                  {isOpen && (
                    <div
                      role="menu"
                      aria-label={c.label}
                      className={cn(
                        panel,
                        "absolute top-0 right-[calc(100%+6px)] z-50 w-56 max-md:top-full max-md:right-0",
                      )}
                    >
                      <div className="flex flex-col gap-px p-1.5">
                        {c.options.map((o) => {
                          const checked = c.selected.includes(o.value);
                          const inner = (
                            <>
                              <CheckboxMark checked={checked} />
                              {o.icon && <o.icon className="size-4 text-muted" aria-hidden="true" />}
                              <span className="flex-1">{o.label}</span>
                            </>
                          );
                          return c.multiple ? (
                            <button
                              key={o.value}
                              type="button"
                              role="menuitemcheckbox"
                              aria-checked={checked}
                              onClick={() => c.onSelect(o.value)}
                              className={row}
                            >
                              {inner}
                            </button>
                          ) : (
                            <button
                              key={o.value}
                              type="button"
                              role="menuitemradio"
                              aria-checked={checked}
                              onClick={() => c.onSelect(o.value)}
                              className={row}
                            >
                              {inner}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
