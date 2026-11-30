"use client";

import { Check } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export type SelectOption = { value: string; label: string };

type SelectProps = {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Submitted with the surrounding form (a hidden input carries the value). */
  name?: string;
  /** Muted label inside the pill, e.g. "History". Clicking it opens the list too. */
  prefix?: string;
  size?: "sm" | "md";
  align?: "start" | "end";
  id?: string;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
};

/**
 * Forza's select: a pill button and a floating list styled like the other menus
 * (the native OS menu can't be styled). Keyboard: ↑↓ to move, Enter/Space to pick,
 * Home/End, Esc to close, or type a letter to jump.
 */
export function Select({
  options,
  value: controlled,
  defaultValue,
  onValueChange,
  name,
  prefix,
  size = "md",
  align = "start",
  id,
  disabled,
  className,
  "aria-label": ariaLabel,
}: SelectProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultValue ?? options[0]?.value ?? "");
  const value = controlled ?? uncontrolled;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const selected = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => !rootRef.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  function openList() {
    setActive(
      Math.max(
        0,
        options.findIndex((o) => o.value === value),
      ),
    );
    setOpen(true);
  }

  function choose(option: SelectOption) {
    if (controlled === undefined) setUncontrolled(option.value);
    setOpen(false);
    buttonRef.current?.focus();
    if (option.value !== value) onValueChange?.(option.value);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (disabled) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    const last = options.length - 1;
    const moves: Record<string, number> = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: last };
    if (e.key in moves) {
      e.preventDefault();
      setActive(Math.min(Math.max(moves[e.key] ?? 0, 0), last));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const option = options[active];
      if (option) choose(option);
    } else if (e.key === "Escape" || e.key === "Tab") {
      setOpen(false);
    } else if (e.key.length === 1) {
      const match = options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (match >= 0) setActive(match);
    }
  }

  const height = size === "sm" ? "h-7 text-xs" : "h-9 text-[13px]";

  return (
    <div ref={rootRef} className={cn("relative inline-flex", className)}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={cn(
          "inline-flex w-full items-center gap-2 rounded-full border border-border-strong bg-card pr-3 pl-4 text-foreground hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50",
          size === "sm" && "border-border pl-3",
          open && "bg-hover",
          height,
        )}
      >
        {prefix && <span className="text-muted">{prefix}</span>}
        <span className="flex-1 truncate text-left">{selected?.label}</span>
        <svg
          className={cn("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={ariaLabel ?? prefix}
          className={cn(
            "absolute top-[calc(100%+6px)] z-40 flex max-h-72 min-w-full flex-col gap-px overflow-y-auto rounded-[14px] border border-border-strong bg-card p-1.5 shadow-[0_20px_50px_rgba(0,0,0,.6)]",
            align === "end" ? "right-0" : "left-0",
          )}
        >
          {options.map((option, i) => {
            const isSelected = option.value === value;
            return (
              <div
                key={option.value}
                id={`${listId}-${i}`}
                role="option"
                tabIndex={-1}
                aria-selected={isSelected}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(option)}
                onKeyDown={onKeyDown}
                className={cn(
                  "flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-[13px] whitespace-nowrap",
                  i === active ? "bg-border text-foreground" : "text-[#d4d4d4]",
                )}
              >
                <span className="flex-1">{option.label}</span>
                <Check className={cn("size-3.5", isSelected ? "opacity-100" : "opacity-0")} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
