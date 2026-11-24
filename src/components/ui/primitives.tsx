import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("rounded-card border border-border bg-card", className)} {...props} />;
}

/** Grouped panel inside a card (shadcn "inner" look). */
export function Inner({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-inner bg-inner", className)} {...props} />;
}

export type TagTone = "run" | "bike" | "swim" | "strength" | "success" | "warning" | "danger" | "info" | "neutral";

const dotClass: Record<TagTone, string> = {
  run: "bg-run",
  bike: "bg-bike",
  swim: "bg-swim",
  strength: "bg-strength",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  neutral: "bg-subtle",
};

/** Outlined pill. Color lives only in the dot. */
export function Tag({ tone, children, className }: { tone?: TagTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center gap-1.5 rounded-full border border-border-strong px-2.5 text-xs whitespace-nowrap",
        className,
      )}
    >
      {tone && <span className={cn("size-[7px] shrink-0 rounded-full", dotClass[tone])} aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Label({ className, ...props }: ComponentProps<"label">) {
  // biome-ignore lint/a11y/noLabelWithoutControl: callers pass htmlFor
  return <label className={cn("text-[13px] text-foreground", className)} {...props} />;
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-10 w-full rounded-full border border-border-strong bg-inner px-4 text-sm text-foreground placeholder:text-subtle",
        className,
      )}
      {...props}
    />
  );
}

/**
 * Pill-shaped select with its own chevron (the native arrow is hidden so it never touches the edge).
 * `prefix` renders a muted label inside the pill; clicking anywhere on the pill opens the menu.
 */
export function Select({ className, prefix, ...props }: ComponentProps<"select"> & { prefix?: string }) {
  return (
    <span className={cn("relative inline-flex h-9 items-center text-[13px]", className)}>
      {prefix && <span className="pointer-events-none absolute left-4 text-muted">{prefix}</span>}
      <select
        className={cn(
          "h-full w-full cursor-pointer appearance-none rounded-full border border-border-strong bg-card pr-10 text-foreground hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50",
          prefix ? "pl-[4.75rem]" : "pl-4",
        )}
        {...props}
      />
      <svg
        className="pointer-events-none absolute right-3.5 size-4 text-muted"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </span>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-[13px] text-danger-soft">
      {children}
    </p>
  );
}

export function PageHeader({ trail }: { trail: string[] }) {
  return (
    <div className="flex min-h-[52px] items-center gap-2 border-b border-separator px-6 text-[13px]">
      {trail.map((part, i) => (
        <span key={part} className="flex items-center gap-2">
          {i > 0 && (
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#8A8A8A"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M9 6l6 6-6 6" />
            </svg>
          )}
          <span className={i === trail.length - 1 ? "text-foreground" : "text-muted"}>{part}</span>
        </span>
      ))}
    </div>
  );
}
