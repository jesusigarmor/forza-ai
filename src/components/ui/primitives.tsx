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

export function FormError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-[13px] text-danger-soft">
      {children}
    </p>
  );
}

/** Breadcrumb header. `nav` sits right after the trail (view chips); `actions` on the right. */
export function PageHeader({ trail, nav, actions }: { trail: string[]; nav?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex min-h-[52px] flex-wrap items-center gap-2 border-b border-separator px-6 py-2 text-[13px]">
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
      {nav && <div className="ml-2 flex min-w-0 items-center">{nav}</div>}
      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  );
}
