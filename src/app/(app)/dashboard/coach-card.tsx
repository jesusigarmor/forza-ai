import { Eye, MessageCircle, Sparkles } from "lucide-react";
import Link from "next/link";
import { InfoTip } from "@/components/ui/info-tip";
import { Inner, Tag } from "@/components/ui/primitives";
import { askCoachHref } from "@/lib/coach-link";
import type { DashboardRange, Readiness, TrainingStatus } from "@/lib/dashboard";
import { RANGE_PHRASE } from "@/lib/dashboard";
import { type CoachInputs, getCoachSummary } from "@/server/services/coach-summary";

/** The one highlighted card: only its outline is blue (the palette's info blue). */
function CoachFrame({ children }: { children: React.ReactNode }) {
  return (
    <section
      aria-label="Coach summary"
      className="relative flex flex-col gap-5 overflow-hidden rounded-card border border-info/40 bg-card p-6"
    >
      {children}
    </section>
  );
}

function CoachLabel({ range, status }: { range: DashboardRange; status: TrainingStatus }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 text-xs text-muted">
        <Sparkles className="size-3.5 text-muted" aria-hidden="true" />
        <span className="font-medium text-foreground">Coach</span>· {RANGE_PHRASE[range]}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="text-xs text-muted">Training status</span>
        <Tag tone={status.tone}>{status.label}</Tag>
        <InfoTip
          label="Training status"
          text={`Worked out from your load (last 7 days vs your usual week), your 28-day fitness load and recovery signals. ${status.reasons.join(" · ")}`}
        />
      </span>
    </div>
  );
}

export type TodayLine = { verdict: Readiness; sleepText?: string; hrvText?: string };

function Today({ today }: { today: TodayLine }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
      <span>Today</span>
      <Tag tone={today.verdict.tone}>{today.verdict.label}</Tag>
      {today.sleepText && <span>{today.sleepText}</span>}
      {today.hrvText && <span>· {today.hrvText}</span>}
    </div>
  );
}

export async function CoachCard({
  userId,
  range,
  inputs,
  fallback,
  today,
  status,
  budgetExempt,
}: {
  userId: string;
  range: DashboardRange;
  inputs: CoachInputs;
  fallback: string;
  today: TodayLine;
  status: TrainingStatus;
  budgetExempt?: boolean;
}) {
  const s = await getCoachSummary(userId, range, inputs, fallback, { budgetExempt, status: status.key });
  const time = s.createdAt?.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return (
    <CoachFrame>
      <CoachLabel range={range} status={status} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-8">
        <div className="flex flex-col gap-2">
          {s.headline && <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.02em]">{s.headline}</h1>}
          <p className="text-[15px] leading-relaxed text-foreground/85">{s.body}</p>
        </div>
        {(s.nextDays.length > 0 || s.watch) && (
          <div className="flex flex-col gap-3">
            {s.nextDays.length > 0 && (
              <Inner className="flex flex-col gap-2 px-4 py-3.5">
                <span className="text-xs font-medium tracking-wide text-muted uppercase">Next 7 days</span>
                <ol className="flex flex-col gap-1.5 text-sm">
                  {s.nextDays.map((d, i) => (
                    <li key={d} className="flex gap-2.5">
                      <span className="tabular w-4 shrink-0 text-subtle">{i + 1}</span>
                      <span>{d}</span>
                    </li>
                  ))}
                </ol>
              </Inner>
            )}
            {s.watch && (
              <p className="flex items-center gap-2 px-1 text-[13px] text-muted">
                <Eye className="size-3.5 shrink-0" aria-hidden="true" />
                <span>
                  <span className="text-foreground">Watch:</span> {s.watch}
                </span>
              </p>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <Today today={today} />
          <Link
            href={askCoachHref(`Explain my training status (${status.label}) and plan my next 7 days in detail.`)}
            className="flex items-center gap-1.5 text-[13px] text-muted hover:text-foreground"
          >
            <MessageCircle className="size-3.5" aria-hidden="true" />
            Talk it through
          </Link>
        </div>
        <span className="text-xs text-subtle">
          {s.note ??
            (s.source === "coach"
              ? `Written by your coach${s.model ? ` · ${s.model}` : ""}${time ? ` · ${time}` : ""}`
              : "")}
        </span>
      </div>
    </CoachFrame>
  );
}

/** Shown while the coach writes (streams in; the rest of the page doesn't wait). */
export function CoachCardSkeleton({
  range,
  today,
  status,
}: {
  range: DashboardRange;
  today: TodayLine;
  status: TrainingStatus;
}) {
  return (
    <CoachFrame>
      <CoachLabel range={range} status={status} />
      <div className="flex animate-pulse flex-col gap-3 lg:w-3/5" aria-hidden="true">
        <div className="h-7 w-2/5 rounded-md bg-border" />
        <div className="h-4 w-full rounded bg-border" />
        <div className="h-4 w-4/5 rounded bg-border" />
      </div>
      <span className="text-xs text-muted">Your coach is planning your next days…</span>
      <Today today={today} />
    </CoachFrame>
  );
}
