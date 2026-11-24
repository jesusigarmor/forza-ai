"use client";

import { type ReactNode, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Tiny hover label (e.g. "Avg HR") for compact chips. Rendered in a portal above the element,
 * flipping below near the top of the screen, so scroll containers never clip it.
 * Screen readers get the same name from the chip's own sr-only text.
 */
export function HoverHint({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; below: boolean } | null>(null);

  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const below = r.top < 40;
    setPos({ x: r.left + r.width / 2, y: below ? r.bottom + 6 : r.top - 6, below });
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover-only visual hint; the name is also in sr-only text.
    <span ref={ref} className={className} onMouseEnter={show} onMouseLeave={() => setPos(null)}>
      {children}
      {pos &&
        createPortal(
          <span
            role="tooltip"
            style={{
              left: pos.x,
              top: pos.y,
              transform: `translate(-50%, ${pos.below ? "0" : "-100%"})`,
            }}
            className="pointer-events-none fixed z-[60] rounded-md border border-border-strong bg-[#262626] px-2 py-1 text-[11px] whitespace-nowrap text-foreground shadow-[0_6px_20px_rgba(0,0,0,.45)]"
          >
            {label}
          </span>,
          document.body,
        )}
    </span>
  );
}
