import { useId } from "react";
import { cn } from "@/lib/cn";

/**
 * Small ⓘ with an explanation. Shows on hover, on keyboard focus and on tap (touch focuses
 * the button), so it works everywhere without JavaScript. Pure CSS: usable in server components.
 */
export function InfoTip({
  text,
  label,
  side = "top",
  align = "start",
}: {
  text: string;
  label: string;
  side?: "top" | "bottom";
  align?: "start" | "end";
}) {
  const id = useId();
  return (
    <span className="group/tip relative inline-flex align-middle">
      <button
        type="button"
        aria-label={`What is ${label}?`}
        aria-describedby={id}
        className="grid size-4 place-items-center rounded-full text-subtle outline-none hover:text-foreground focus-visible:text-foreground"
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
      </button>
      <span
        id={id}
        role="tooltip"
        className={cn(
          "pointer-events-none invisible absolute z-50 w-60 rounded-lg border border-border-strong bg-[#262626] px-3 py-2 text-left text-xs leading-snug font-normal whitespace-normal text-foreground opacity-0 shadow-[0_10px_30px_rgba(0,0,0,.5)] transition-opacity",
          "group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100",
          side === "top" ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]",
          align === "start" ? "-left-2" : "-right-2",
        )}
      >
        {text}
      </span>
    </span>
  );
}
