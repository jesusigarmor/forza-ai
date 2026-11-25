import { Sparkles, X } from "lucide-react";
import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { Card, Inner, Tag } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { DASHBOARD_RANGES, type DashboardRange } from "@/lib/dashboard";
import { getAthleteProfile } from "@/server/services/users";

/** Dashboard URL state: range, tab (view), open detail panel and trophies period. */
export type DashParams = { range?: string; view?: string; detail?: string; period?: string };

export const VIEWS = ["general", "training", "health", "trophies"] as const;
export type DashView = (typeof VIEWS)[number];
export const VIEW_LABEL: Record<DashView, string> = {
  general: "General",
  training: "Training",
  health: "Health",
  trophies: "Trophies",
};

/** Link to the dashboard keeping the current params, with some changed (null removes one). */
export function dashHref(current: DashParams, changes: Partial<Record<keyof DashParams, string | null>>) {
  const next = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...current, ...changes })) if (v) next.set(k, v);
  const q = next.toString();
  return `/dashboard${q ? `?${q}` : ""}`;
}

/** URL range wins; otherwise the user's last choice; otherwise 4 weeks. */
export async function resolveRange(userId: string, param: string | undefined): Promise<DashboardRange> {
  if (param && (DASHBOARD_RANGES as readonly string[]).includes(param)) return param as DashboardRange;
  const saved = (await getAthleteProfile(userId))?.dashboardPrefs?.range;
  return saved && (DASHBOARD_RANGES as readonly string[]).includes(saved) ? (saved as DashboardRange) : "4w";
}

/** Card with a title (linking to its detail panel when given), help and content. */
export function ChartCard({
  title,
  subtitle,
  help,
  detailHref,
  className,
  children,
}: {
  title: string;
  subtitle?: string;
  help?: React.ReactNode;
  detailHref?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={cn("flex min-w-0 flex-col gap-4 p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <h3 className="flex items-center gap-1.5 text-[15px] font-semibold">
            {title}
            {help}
          </h3>
          {subtitle && <span className="text-xs text-muted">{subtitle}</span>}
        </div>
        {detailHref && (
          <Link href={detailHref} scroll={false} className="shrink-0 text-[13px] text-muted hover:text-foreground">
            Details →
          </Link>
        )}
      </div>
      {children}
    </Card>
  );
}

/** Small fact inside panels and tab cards. */
export function Fact({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-xs text-muted">{label}</span>
      <span className="tabular truncate text-lg font-semibold">{value}</span>
      {detail && <span className="truncate text-xs text-muted">{detail}</span>}
    </div>
  );
}

export function FactGrid({ children }: { children: React.ReactNode }) {
  return <Inner className="grid grid-cols-2 gap-x-4 gap-y-4 px-4 py-4 sm:grid-cols-3">{children}</Inner>;
}

/** Right-hand detail panel, same pattern as the activity panel. */
export function DetailPanel({
  title,
  subtitle,
  closeHref,
  askHref,
  children,
}: {
  title: string;
  subtitle: string;
  closeHref: string;
  /** Opens a coach chat about this metric */
  askHref?: string;
  children: React.ReactNode;
}) {
  return (
    <aside
      aria-label={`${title} details`}
      className="w-full shrink-0 border-separator max-lg:border-t lg:sticky lg:top-0 lg:h-dvh lg:w-[520px] lg:overflow-y-auto lg:border-l"
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col">
            <h2 className="text-[22px] font-semibold tracking-[-0.02em]">{title}</h2>
            <span className="text-[13px] text-muted">{subtitle}</span>
            {askHref && (
              <Link
                href={askHref}
                className="mt-2 flex items-center gap-1.5 text-[13px] text-muted hover:text-foreground"
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                Ask the coach about this
              </Link>
            )}
          </div>
          <Link
            href={closeHref}
            scroll={false}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-full border border-border-strong text-muted hover:bg-hover hover:text-foreground"
          >
            <X className="size-3.5" />
          </Link>
        </div>
        {children}
      </div>
    </aside>
  );
}

export function PanelSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export function Explain({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] leading-relaxed text-muted">{children}</p>;
}

export function NoData({ firstName }: { firstName?: string }) {
  return (
    <Card className="flex flex-col gap-[18px] p-[22px]">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex flex-1 basis-60 flex-col">
          {firstName && <span className="text-xs text-muted">Welcome, {firstName}</span>}
          <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Connect a data source</h1>
        </div>
        <Tag tone="neutral">No data yet</Tag>
      </div>
      <Inner className="px-[18px] py-4 text-sm text-muted">
        Forza reads your activities, sleep, HRV and recovery from Garmin. Once connected, this page shows how recovered
        you are today, your training load and your recent sessions.
      </Inner>
      <div>
        <LinkButton href="/account/connectors">Connect Garmin</LinkButton>
      </div>
    </Card>
  );
}
