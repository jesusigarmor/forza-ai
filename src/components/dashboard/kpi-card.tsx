import { ArrowRight, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import type { Trend } from "@/lib/dashboard";
import { InfoTip } from "../ui/info-tip";
import { Tag } from "../ui/primitives";

const ICON = { up: TrendingUp, down: TrendingDown, flat: ArrowRight };
/** Trend badges colour the icon by direction: blue rising, green holding, yellow falling. */
const ICON_COLOR = { up: "text-info", flat: "text-success", down: "text-warning" };

/**
 * Headline number with its change vs the previous period, explained in words (shadcn section-card style).
 * The whole card opens the metric's detail panel.
 */
export function KpiCard({
  href,
  active,
  title,
  help,
  value,
  suffix,
  badge,
  trend,
  sentence,
  meaning,
}: {
  href: string;
  active?: boolean;
  title: string;
  help: string;
  value: string;
  suffix?: string;
  /** Text in the top-right badge, e.g. "+3" or "Ratio 0.87" */
  badge?: string;
  trend: Trend;
  sentence: string;
  meaning?: string | null;
}) {
  const Icon = ICON[trend.direction];
  return (
    <div
      className={cn(
        "relative flex min-w-0 flex-col gap-1 rounded-card border bg-card p-5 transition-colors hover:border-border-strong",
        active ? "border-border-strong bg-hover" : "border-border",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[13px] text-muted">
          <Link
            href={href}
            scroll={false}
            aria-current={active ? "true" : undefined}
            className="outline-none after:absolute after:inset-0 after:rounded-card focus-visible:after:ring-2 focus-visible:after:ring-border-strong"
          >
            {title}
          </Link>
          <span className="relative z-10 inline-flex">
            <InfoTip label={title} text={help} />
          </span>
        </span>
        {badge && (
          <Tag className="tabular shrink-0">
            <Icon className={cn("size-3.5", ICON_COLOR[trend.direction])} aria-hidden="true" />
            {badge}
          </Tag>
        )}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="tabular truncate text-[28px] leading-tight font-semibold tracking-[-0.02em]">{value}</span>
        {suffix && <span className="text-[13px] text-muted">{suffix}</span>}
      </div>
      <div className="mt-auto flex flex-col gap-0.5 pt-3 text-[13px]">
        <span className="flex items-center gap-1.5 font-medium">
          {sentence}
          <Icon className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
        </span>
        {meaning && <span className="text-muted">{meaning}</span>}
      </div>
    </div>
  );
}
