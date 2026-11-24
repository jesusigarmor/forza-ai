import { Check } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const box = "size-4 shrink-0 rounded-[4px] border";

/** Forza's checkbox: monochrome (white when checked), never the browser's accent colour. */
export function Checkbox({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  return (
    <span className={cn("relative inline-grid size-4 shrink-0 place-items-center", className)}>
      <input
        type="checkbox"
        {...props}
        className={cn(
          box,
          "peer cursor-pointer appearance-none border-border-strong bg-transparent checked:border-foreground checked:bg-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
        )}
      />
      <Check
        className="pointer-events-none absolute size-3 text-background opacity-0 peer-checked:opacity-100"
        strokeWidth={3}
        aria-hidden="true"
      />
    </span>
  );
}

/** The same look as a plain visual, for menu items that carry their own role and state. */
export function CheckboxMark({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        box,
        "inline-grid place-items-center",
        checked ? "border-foreground bg-foreground text-background" : "border-border-strong",
      )}
    >
      {checked && <Check className="size-3" strokeWidth={3} />}
    </span>
  );
}
