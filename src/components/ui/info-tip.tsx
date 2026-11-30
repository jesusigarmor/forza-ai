"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const GAP = 6;
const MARGIN = 8;

/**
 * Small ⓘ with an explanation, shown on hover, keyboard focus or tap.
 * Rendered in a portal and positioned within the viewport: it prefers the requested side,
 * flips when there's no room, and never runs off the screen or gets clipped by a container.
 */
export function InfoTip({
  text,
  label,
  side = "top",
}: {
  text: string;
  label: string;
  side?: "top" | "bottom";
  /** Kept for compatibility; horizontal position is now automatic. */
  align?: "start" | "end";
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);

  const place = useCallback(() => {
    const button = buttonRef.current?.getBoundingClientRect();
    const tip = tipRef.current?.getBoundingClientRect();
    if (!button || !tip) return;
    const above = button.top - GAP - tip.height;
    const below = button.bottom + GAP;
    const fitsAbove = above >= MARGIN;
    const fitsBelow = below + tip.height <= window.innerHeight - MARGIN;
    const top = side === "top" ? (fitsAbove || !fitsBelow ? above : below) : fitsBelow || !fitsAbove ? below : above;
    const centered = button.left + button.width / 2 - tip.width / 2;
    const left = Math.min(Math.max(centered, MARGIN), window.innerWidth - tip.width - MARGIN);
    setPos({ top: Math.max(top, MARGIN), left });
  }, [side]);

  useLayoutEffect(() => {
    if (open) place();
    else setPos(null);
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={`What is ${label}?`}
        aria-describedby={id}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        // Tap/click keeps it open (focus already opened it); don't trigger a parent row's click.
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className="inline-grid size-4 shrink-0 place-items-center rounded-full align-middle text-subtle outline-none hover:text-foreground focus-visible:text-foreground"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5" strokeLinecap="round" />
          <circle cx="12" cy="7.75" r=".9" fill="currentColor" stroke="none" />
        </svg>
        {/* Always in the DOM so screen readers can read the description. */}
        <span id={id} className="sr-only">
          {text}
        </span>
      </button>
      {open &&
        createPortal(
          <span
            ref={tipRef}
            role="tooltip"
            style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? "visible" : "hidden" }}
            className="pointer-events-none fixed z-[60] w-max max-w-64 rounded-lg border border-border-strong bg-[#262626] px-3 py-2 text-left text-xs leading-snug font-normal whitespace-normal text-foreground shadow-[0_10px_30px_rgba(0,0,0,.5)]"
          >
            {text}
          </span>,
          document.body,
        )}
    </>
  );
}
