import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { RangeSelector } from "@/components/dashboard/range-selector";
import { PageHeader } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import {
  buildSummary,
  compare,
  type DashboardRange,
  loadRatio,
  loadTrend,
  PREVIOUS_PHRASE,
  RANGE_DAYS,
  RANGE_PHRASE,
  readiness,
  type Trend,
  trendMeaning,
  trendSentence,
} from "@/lib/dashboard";
import { formatDay, formatHours, type SportKey, sportLabel } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { getOverviewFacts, getRecentActivities, getToday, type OverviewFacts } from "@/server/services/dashboard";
import { getAthleteProfile } from "@/server/services/users";
import { saveDashboardRange } from "./actions";
import { CoachCard, CoachCardSkeleton, type TodayLine } from "./coach-card";
import { DETAILS, Detail, type DetailKey } from "./details";
import { type DashParams, type DashView, dashHref, NoData, resolveRange, VIEWS } from "./shared";
import { HealthTab, TrainingTab } from "./tabs";
import { TrophiesTab } from "./trophies-tab";

export const metadata: Metadata = { title: "Dashboard" };

const hours = (h: number) => formatHours(h * 3600);
const int = (v: number) => Math.round(v).toString();
const thousands = (v: number) => Math.round(v).toLocaleString("en-US");
const r1 = (v: number | null | undefined) => (v == null ? null : Math.round(v * 10) / 10);
/** A metric for the coach: values, change and a verdict computed here, so the model never does the maths. */
const metric = (p: { current: number | null; previous: number | null }, t: Trend, better: "up" | "down" | "none") => ({
  now: r1(p.current),
  before: r1(p.previous),
  change: r1(t.delta),
  verdict:
    t.delta == null
      ? "no comparison"
      : t.direction === "flat"
        ? "about the same"
        : better === "none"
          ? t.direction === "up"
            ? "more"
            : "less"
          : t.tone === "success"
            ? "better"
            : "worse",
});

/** Badge text such as "+3" or "−1.2"; nothing when flat or unknown. */
const signed = (trend: Trend, format: (abs: number) => string) =>
  trend.delta == null || trend.direction === "flat"
    ? undefined
    : `${trend.delta > 0 ? "+" : "−"}${format(Math.abs(trend.delta))}`;

const LOAD_SHORT: Record<string, string> = {
  "Productive range": "Productive",
  "Below your usual load": "Below usual",
  "High, watch recovery": "High",
  "Spike, injury risk": "Spike",
  "Not enough history": "Building",
};

export default async function DashboardPage({ searchParams }: { searchParams: Promise<DashParams> }) {
  const { user } = await requireUser();
  const sp = await searchParams;
  const range = await resolveRange(user.id, sp.range);
  const days = RANGE_DAYS[range];
  const view: DashView = (VIEWS as readonly string[]).includes(sp.view ?? "") ? (sp.view as DashView) : "health";
  const detail = (DETAILS as readonly string[]).includes(sp.detail ?? "") ? (sp.detail as DetailKey) : null;
  const params: DashParams = { range, view: sp.view, detail: sp.detail, period: sp.period };

  const [facts, today, recent, profile] = await Promise.all([
    getOverviewFacts(user.id, days),
    getToday(user.id),
    getRecentActivities(user.id),
    getAthleteProfile(user.id),
  ]);
  const units = profile?.units ?? "metric";

  if (!today.sleep && !today.day && recent.length === 0) {
    return (
      <>
        <PageHeader trail={["Dashboard"]} />
        <div className="w-full px-4 py-6 lg:px-6">
          <NoData firstName={user.name.split(" ")[0]} />
        </div>
      </>
    );
  }

  const k = kpis(facts, range);
  const todayLine: TodayLine = {
    verdict: readiness(today.hrv?.status ?? null, today.sleep?.score ?? null),
    sleepText: today.sleep?.sleepS ? `slept ${formatHours(today.sleep.sleepS)}` : undefined,
    hrvText: today.hrv?.value
      ? `HRV ${today.hrv.value} ms${today.hrv.status ? ` (${today.hrv.status.toLowerCase()})` : ""}`
      : undefined,
  };

  // Numbers the coach summarizes (no names or free text: only metrics).
  const coachInputs = {
    today: new Date().toISOString().slice(0, 10),
    period: RANGE_PHRASE[range],
    compared_with: PREVIOUS_PHRASE[range],
    today_readiness: {
      verdict: todayLine.verdict.label,
      slept_hours_last_night: r1(today.sleep?.sleepS ? today.sleep.sleepS / 3600 : null),
      sleep_score_last_night: today.sleep?.score ?? null,
      hrv_ms: today.hrv?.value ?? null,
      hrv_status: today.hrv?.status ?? null,
      body_battery_high_today: today.day?.bodyBatteryHigh ?? null,
    },
    sleep_score_avg: metric(facts.sleep.score, k.sleepScore, "up"),
    sleep_hours_avg: metric(facts.sleep.hours, k.sleepHours, "up"),
    stress_avg: metric(facts.recovery.stress, k.stress, "down"),
    body_battery_high_avg: metric(facts.recovery.bodyBattery, k.bodyBattery, "up"),
    resting_hr_avg: metric(facts.recovery.restingHr, k.restingHr, "down"),
    steps_avg: metric(facts.steps.avg, k.steps, "up"),
    vo2max: metric({ current: k.vo2Latest, previous: k.vo2Before }, k.vo2, "up"),
    training_hours_per_week: metric({ current: k.totalNow, previous: k.totalBefore }, k.trainingTime, "none"),
    training_hours_per_week_by_sport: Object.fromEntries(
      facts.training.map((t) => [t.sport, { now: r1(t.perWeek.current), before: r1(t.perWeek.previous) }]),
    ),
    load: { state: k.ratio.band, ratio_7d_vs_usual_week: r1(k.ratio.ratio), trend: k.trend.label },
  };
  const fallback = buildSummary({
    rangeLabel: RANGE_PHRASE[range],
    weeklyHours: k.totalNow,
    topSport: k.topSport,
    loadBand: k.ratio.band,
    loadTrend: k.trend.label,
    sleepHours: facts.sleep.hours.current,
    sleepScore: facts.sleep.score.current,
    sleepScoreDelta: k.sleepScore.delta,
    restingHr: facts.recovery.restingHr.current,
    restingHrTrend: k.restingHr.direction,
  });

  // Clicking an open card closes its panel.
  const href = (key: DetailKey) => dashHref(params, { detail: detail === key ? null : key });
  const sentence = (t: Trend, f: (abs: number) => string) => trendSentence(t, f(Math.abs(t.delta ?? 0)), range);
  const vo2Sentence =
    k.vo2.delta == null
      ? "Nothing to compare with yet"
      : k.vo2.direction === "flat"
        ? `Same as before the ${RANGE_PHRASE[range]}`
        : `${k.vo2.direction === "up" ? "Up" : "Down"} ${Math.abs(k.vo2.delta).toFixed(1)} since before the ${RANGE_PHRASE[range]}`;

  return (
    <>
      <PageHeader trail={["Dashboard"]} actions={<RangeSelector value={range} onSave={saveDashboardRange} />} />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-6 lg:px-6">
          <Suspense key={range} fallback={<CoachCardSkeleton range={range} today={todayLine} />}>
            <CoachCard
              userId={user.id}
              range={range}
              inputs={coachInputs}
              fallback={fallback}
              today={todayLine}
              budgetExempt={user.role === "admin"}
            />
          </Suspense>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
            <KpiCard
              href={href("sleep")}
              active={detail === "sleep"}
              title="Sleep score"
              help="Average nightly sleep score (0–100, 80+ is good). Next to it, the average time asleep."
              value={facts.sleep.score.current != null ? int(facts.sleep.score.current) : "—"}
              suffix={facts.sleep.hours.current != null ? `· ${hours(facts.sleep.hours.current)} a night` : undefined}
              badge={signed(k.sleepScore, int)}
              trend={k.sleepScore}
              sentence={sentence(k.sleepScore, int)}
              meaning={trendMeaning("sleep", k.sleepScore)}
            />
            <KpiCard
              href={href("stress")}
              active={detail === "stress"}
              title="Stress"
              help="Average daily stress (0–100). Lower is calmer; training counts as stress too."
              value={facts.recovery.stress.current != null ? int(facts.recovery.stress.current) : "—"}
              suffix="avg / day"
              badge={signed(k.stress, int)}
              trend={k.stress}
              sentence={sentence(k.stress, int)}
              meaning={trendMeaning("stress", k.stress)}
            />
            <KpiCard
              href={href("bodyBattery")}
              active={detail === "bodyBattery"}
              title="Body Battery"
              help="Average daily high of Body Battery (0–100 energy reserve), usually reached right after sleep."
              value={facts.recovery.bodyBattery.current != null ? int(facts.recovery.bodyBattery.current) : "—"}
              suffix="avg high"
              badge={signed(k.bodyBattery, int)}
              trend={k.bodyBattery}
              sentence={sentence(k.bodyBattery, int)}
              meaning={trendMeaning("bodyBattery", k.bodyBattery)}
            />
            <KpiCard
              href={href("restingHr")}
              active={detail === "restingHr"}
              title="Resting heart rate"
              help="Average resting heart rate. Lower usually means fitter and better rested."
              value={facts.recovery.restingHr.current != null ? facts.recovery.restingHr.current.toFixed(1) : "—"}
              suffix="bpm"
              badge={signed(k.restingHr, (v) => v.toFixed(1))}
              trend={k.restingHr}
              sentence={sentence(k.restingHr, (v) => `${v.toFixed(1)} bpm`)}
              meaning={trendMeaning("restingHr", k.restingHr)}
            />
            <KpiCard
              href={href("load")}
              active={detail === "load"}
              title="Training load"
              help="Your last 7 days compared with your usual week (28-day average). 0.8–1.3 builds fitness safely; above 1.5 is a spike."
              value={LOAD_SHORT[k.ratio.band] ?? k.ratio.band}
              badge={k.ratio.ratio == null ? undefined : `Ratio ${k.ratio.ratio.toFixed(2)}`}
              trend={{ delta: 0, direction: k.trend.direction, tone: k.ratio.tone }}
              sentence={`${k.trend.label} over the ${RANGE_PHRASE[range]}`}
              meaning={k.ratio.band}
            />
            <KpiCard
              href={href("trainingTime")}
              active={detail === "trainingTime"}
              title="Training time"
              help="Average hours of training per week, all sports."
              value={hours(k.totalNow)}
              suffix="/ week"
              badge={signed(k.trainingTime, hours)}
              trend={k.trainingTime}
              sentence={sentence(k.trainingTime, hours)}
              meaning={
                k.topSport
                  ? `Mostly ${sportLabel[k.topSport].toLowerCase()}`
                  : trendMeaning("trainingTime", k.trainingTime)
              }
            />
            <KpiCard
              href={href("vo2")}
              active={detail === "vo2"}
              title="VO2 max"
              help="Garmin's estimate of aerobic fitness (ml/kg/min). It's measured occasionally, so this compares your latest value with the last one before the period."
              value={k.vo2Latest != null ? k.vo2Latest.toFixed(1) : "—"}
              suffix="ml/kg/min"
              badge={signed(k.vo2, (v) => v.toFixed(1))}
              trend={k.vo2}
              sentence={vo2Sentence}
              meaning={k.vo2LastDay ? `Last estimate ${formatDay(k.vo2LastDay)}` : trendMeaning("vo2", k.vo2)}
            />
            <KpiCard
              href={href("steps")}
              active={detail === "steps"}
              title="Steps"
              help="Average steps per day."
              value={facts.steps.avg.current != null ? thousands(facts.steps.avg.current) : "—"}
              suffix="/ day"
              badge={signed(k.steps, thousands)}
              trend={k.steps}
              sentence={sentence(k.steps, thousands)}
              meaning={trendMeaning("steps", k.steps)}
            />
          </div>

          <nav aria-label="Dashboard sections" className="mt-2 flex">
            <div className="flex gap-1 rounded-[10px] border border-border bg-card p-1">
              {VIEWS.map((v) => (
                <Link
                  key={v}
                  href={dashHref(params, { view: v === "health" ? null : v })}
                  scroll={false}
                  aria-current={view === v ? "page" : undefined}
                  className={cn(
                    "flex h-8 items-center rounded-md px-4 text-[13px]",
                    view === v ? "bg-border-strong text-foreground" : "text-muted hover:text-foreground",
                  )}
                >
                  {v === "health" ? "Health" : v === "training" ? "Training" : "Trophies"}
                </Link>
              ))}
            </div>
          </nav>

          {view === "health" && <HealthTab userId={user.id} days={days} range={range} params={params} />}
          {view === "training" && (
            <TrainingTab userId={user.id} days={days} range={range} params={params} facts={facts} />
          )}
          {view === "trophies" && <TrophiesTab userId={user.id} params={params} units={units} />}
        </div>

        {detail && (
          <Detail
            detail={detail}
            userId={user.id}
            days={days}
            range={range}
            facts={facts}
            closeHref={dashHref(params, { detail: null })}
          />
        )}
      </div>
    </>
  );
}

/** Trends for every KPI: this period vs the previous one of the same length. */
function kpis(facts: OverviewFacts, range: DashboardRange) {
  const days = RANGE_DAYS[range];
  const periodStart = new Date(Date.now() - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const vo2Points = facts.vo2.series.filter((p) => p.value != null);
  const vo2Latest = vo2Points.at(-1)?.value ?? null;
  const vo2Before = vo2Points.filter((p) => p.day < periodStart).at(-1)?.value ?? null;

  const totalNow = facts.training.reduce((sum, s) => sum + s.perWeek.current, 0);
  const totalBefore = facts.training.reduce((sum, s) => sum + s.perWeek.previous, 0);
  const top = [...facts.training].sort((a, b) => b.perWeek.current - a.perWeek.current)[0];

  return {
    sleepScore: compare(facts.sleep.score.current, facts.sleep.score.previous, "up", 0.5),
    sleepHours: compare(facts.sleep.hours.current, facts.sleep.hours.previous, "up", 1 / 12),
    stress: compare(facts.recovery.stress.current, facts.recovery.stress.previous, "down", 0.5),
    bodyBattery: compare(facts.recovery.bodyBattery.current, facts.recovery.bodyBattery.previous, "up", 0.5),
    restingHr: compare(facts.recovery.restingHr.current, facts.recovery.restingHr.previous, "down", 0.4),
    steps: compare(facts.steps.avg.current, facts.steps.avg.previous, "up", 100),
    trainingTime: compare(totalNow, totalBefore, "none", 0.25),
    vo2: compare(vo2Latest, vo2Before, "up", 0.05),
    vo2Latest,
    vo2Before,
    vo2LastDay: vo2Points.at(-1)?.day ?? null,
    totalNow,
    totalBefore,
    topSport: top && top.perWeek.current > 0 ? (top.sport as SportKey) : null,
    ratio: loadRatio(facts.load.acuteNow, facts.load.chronicNow),
    trend: loadTrend(facts.load.acuteNow, facts.load.acuteBefore),
  };
}
