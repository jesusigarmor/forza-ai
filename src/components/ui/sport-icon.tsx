import { Activity, Bike, Dumbbell, Footprints, type LucideIcon, Waves } from "lucide-react";
import { cn } from "@/lib/cn";
import type { SportKey } from "@/lib/format";
import { sportLabel } from "@/lib/format";

export const SPORT_ICON: Record<SportKey, LucideIcon> = {
  run: Footprints,
  bike: Bike,
  swim: Waves,
  strength: Dumbbell,
  other: Activity,
};

/** Monochrome icon chip for a sport (no colour; the name is in the tooltip and for screen readers). */
export function SportIcon({ sport, className }: { sport: SportKey; className?: string }) {
  const Icon = SPORT_ICON[sport];
  return (
    <span
      title={sportLabel[sport]}
      className={cn(
        "inline-grid size-[26px] shrink-0 place-items-center rounded-md border border-border-strong bg-inner text-muted",
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{sportLabel[sport]}</span>
    </span>
  );
}
