import { Sparkles } from "lucide-react";
import { Inner, Tag } from "@/components/ui/primitives";
import type { DashboardRange, Readiness } from "@/lib/dashboard";
import { RANGE_PHRASE } from "@/lib/dashboard";
import { type CoachInputs, getCoachSummary } from "@/server/services/coach-summary";

/** The one highlighted card: yellow outline and a soft glow from the top-left corner. */
function CoachFrame({ children }: { children: React.ReactNode }) {
  return (
    <section
      aria-label="Coach summary"
      className="relative flex flex-col gap-4 overflow-hidden rounded-card border border-[#facc15]/45 bg-card p-6"
      style={{
        backgroundImage: "radial-gradient(90% 140% at 0% 0%, rgba(250, 204, 21, 0.09), transparent 55%)",
      }}
    >
      {children}
    </section>
  );
}

function CoachLabel({ range }: { range: DashboardRange }) {
  return (
    <span className="flex items-center gap-2 text-xs text-muted">
      <Sparkles className="size-3.5 text-[#facc15]" aria-hidden="true" />
      <span className="font-medium text-foreground">Coach</span>· {RANGE_PHRASE[range]}
    </span>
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
  budgetExempt,
}: {
  budgetExempt?: boolean;
  userId: string;
  range: DashboardRange;
  inputs: CoachInputs;
  fallback: string;
  today: TodayLine;
}) {
  const s = await getCoachSummary(userId, range, inputs, fallback, { budgetExempt });
  const time = s.createdAt?.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return (
    <CoachFrame>
      <CoachLabel range={range} />
      <div className="flex max-w-[80ch] flex-col gap-2">
        {s.headline && <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.02em]">{s.headline}</h1>}
        <p className="text-[15px] leading-relaxed text-foreground/85">{s.body}</p>
      </div>
      {s.focus && (
        <Inner className="flex max-w-[80ch] items-baseline gap-3 px-4 py-3 text-sm">
          <span className="shrink-0 text-xs font-medium tracking-wide text-[#facc15] uppercase">Focus</span>
          <span>{s.focus}</span>
        </Inner>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Today today={today} />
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
export function CoachCardSkeleton({ range, today }: { range: DashboardRange; today: TodayLine }) {
  return (
    <CoachFrame>
      <CoachLabel range={range} />
      <div className="flex max-w-[80ch] animate-pulse flex-col gap-3" aria-hidden="true">
        <div className="h-7 w-2/5 rounded-md bg-border" />
        <div className="h-4 w-full rounded bg-border" />
        <div className="h-4 w-4/5 rounded bg-border" />
      </div>
      <span className="text-xs text-muted">Your coach is reading your numbers…</span>
      <Today today={today} />
    </CoachFrame>
  );
}
