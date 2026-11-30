import { AreaTrend, DailyBars, StackedBars, TrendChart, VolumeChart, ZoneRadar } from "@/components/charts/charts";
import { SegmentedBar } from "@/components/charts/segmented-bar";
import { askCoachHref } from "@/lib/coach-link";
import {
  compare,
  type DashboardRange,
  loadRatio,
  loadTrend,
  PREVIOUS_PHRASE,
  RANGE_PHRASE,
  SLEEP_STAGES,
  weeklyAverages,
} from "@/lib/dashboard";
import { formatDay, formatHours, sportLabel } from "@/lib/format";
import {
  getHealthSeries,
  getLoadSeries,
  getVo2Series,
  getWeeklyVolume,
  getZoneMix,
  type OverviewFacts,
} from "@/server/services/dashboard";
import { DetailPanel, Explain, Fact, FactGrid, PanelSection } from "./shared";
import { SPORT_ORDER, sportSegments, volumeRows } from "./tabs";

export const DETAILS = [
  "sleep",
  "hrv",
  "stress",
  "bodyBattery",
  "restingHr",
  "steps",
  "load",
  "trainingTime",
  "zones",
  "vo2",
] as const;
export type DetailKey = (typeof DETAILS)[number];

const TITLES: Record<DetailKey, string> = {
  sleep: "Sleep",
  hrv: "HRV",
  stress: "Stress",
  bodyBattery: "Body Battery",
  restingHr: "Resting heart rate",
  steps: "Steps",
  load: "Training load",
  trainingTime: "Training time",
  zones: "Heart rate zones",
  vo2: "VO2 max",
};

/** The question each panel's "Ask the coach" link starts a chat with. */
const ASK: Record<DetailKey, string> = {
  sleep: "How is my sleep affecting my training, and what should I change?",
  hrv: "What is my HRV telling me about my recovery and training?",
  stress: "How is my stress level affecting my training and recovery?",
  bodyBattery: "Am I recharging enough between sessions? What does my Body Battery say?",
  restingHr: "What does my resting heart rate trend say about fatigue and fitness?",
  steps: "Is my daily activity outside training helping or hurting my recovery?",
  load: "Is my training load right? Should I push, hold or back off next week?",
  trainingTime: "Is my training time and sport mix right for getting fitter?",
  zones: "Is my intensity mix right? Am I doing enough easy and hard work?",
  vo2: "Is my aerobic fitness improving, and how do I keep it going up?",
};

const hours = (h: number) => formatHours(h * 3600);
const num = (v: number | null | undefined, digits = 0, unit = "") => (v == null ? "—" : `${v.toFixed(digits)}${unit}`);
const before = (v: string) => `Before: ${v}`;

/** Lowest and highest day of a series, ignoring nulls. */
function extremes<T extends { day: string }>(rows: T[], key: keyof T) {
  const valid = rows.filter((r) => typeof r[key] === "number") as Array<T & Record<typeof key, number>>;
  if (!valid.length) return { min: null, max: null };
  const min = valid.reduce((a, b) => (b[key] < a[key] ? b : a));
  const max = valid.reduce((a, b) => (b[key] > a[key] ? b : a));
  return { min: { day: min.day, value: min[key] as number }, max: { day: max.day, value: max[key] as number } };
}

const avg = (values: Array<number | null | undefined>) => {
  const v = values.filter((x): x is number => typeof x === "number");
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

export async function Detail({
  detail,
  userId,
  days,
  range,
  facts,
  closeHref,
}: {
  detail: DetailKey;
  userId: string;
  days: number;
  range: DashboardRange;
  facts: OverviewFacts;
  closeHref: string;
}) {
  const subtitle = `${RANGE_PHRASE[range].replace(/^./, (c) => c.toUpperCase())} vs ${PREVIOUS_PHRASE[range]}`;
  return (
    <DetailPanel
      title={TITLES[detail]}
      subtitle={subtitle}
      closeHref={closeHref}
      askHref={askCoachHref(`${ASK[detail]} Look at the ${RANGE_PHRASE[range]}.`)}
    >
      <DetailBody detail={detail} userId={userId} days={days} facts={facts} />
    </DetailPanel>
  );
}

async function DetailBody({
  detail,
  userId,
  days,
  facts,
}: {
  detail: DetailKey;
  userId: string;
  days: number;
  facts: OverviewFacts;
}) {
  const weekly = days > 90;

  switch (detail) {
    case "sleep": {
      const { sleep } = await getHealthSeries(userId, days);
      const { min, max } = extremes(sleep, "score");
      const stageAvg = SLEEP_STAGES.map((s) => ({ ...s, value: avg(sleep.map((r) => r[s.key])) ?? 0 }));
      return (
        <>
          <FactGrid>
            <Fact
              label="Avg score"
              value={num(facts.sleep.score.current)}
              detail={before(num(facts.sleep.score.previous))}
            />
            <Fact
              label="Avg asleep"
              value={facts.sleep.hours.current != null ? hours(facts.sleep.hours.current) : "—"}
              detail={before(facts.sleep.hours.previous != null ? hours(facts.sleep.hours.previous) : "—")}
            />
            <Fact label="Nights" value={String(sleep.length)} />
            <Fact label="Best night" value={num(max?.value)} detail={max ? formatDay(max.day) : undefined} />
            <Fact label="Worst night" value={num(min?.value)} detail={min ? formatDay(min.day) : undefined} />
          </FactGrid>
          <PanelSection title="Sleep score">
            <AreaTrend data={sleep} dataKey="score" name="Sleep score" height={200} />
          </PanelSection>
          <PanelSection title="Your average night">
            <SegmentedBar
              label="Average night by sleep stage"
              segments={stageAvg.map((s) => ({
                key: s.key,
                label: s.name,
                value: s.value,
                color: s.color,
                detail: hours(s.value),
              }))}
            />
          </PanelSection>
          <PanelSection title={weekly ? "Stages, weekly average" : "Stages per night"}>
            <StackedBars
              data={weekly ? weeklyAverages(sleep, ["deep", "rem", "light", "awake"]) : sleep}
              parts={[...SLEEP_STAGES]}
              unit=" h"
              weekly={weekly}
            />
          </PanelSection>
          <Explain>
            The sleep score (0–100) weighs duration, stages, stress and restlessness: 80+ is good, under 60 poor. Deep
            sleep drives physical recovery and REM mental recovery; both shrink after late, hard sessions or alcohol.
          </Explain>
        </>
      );
    }

    case "hrv": {
      const { hrv } = await getHealthSeries(userId, days);
      const values = hrv.filter((r) => r.value != null);
      const below = values.filter((r) => r.low != null && (r.value as number) < r.low).length;
      const above = values.filter((r) => r.high != null && (r.value as number) > r.high).length;
      const latest = values.at(-1);
      return (
        <>
          <FactGrid>
            <Fact label="Avg HRV" value={num(avg(values.map((r) => r.value)), 0, " ms")} />
            <Fact
              label="Baseline"
              value={latest?.low != null ? `${latest.low}–${latest.high} ms` : "—"}
              detail="Latest range"
            />
            <Fact label="Latest status" value={latest?.status ? latest.status.toLowerCase() : "—"} />
            <Fact label="Nights below" value={String(below)} detail={`of ${values.length}`} />
            <Fact label="Nights above" value={String(above)} detail={`of ${values.length}`} />
          </FactGrid>
          <PanelSection title="Nightly HRV">
            <AreaTrend
              data={hrv}
              dataKey="value"
              name="HRV"
              unit=" ms"
              band={{ low: "low", high: "high", name: "Baseline" }}
            />
          </PanelSection>
          <Explain>
            HRV is the variation between heartbeats overnight. Higher than your own normal usually means you're
            recovered; several nights below the baseline band often follow hard training, short sleep, alcohol or
            getting sick. Compare it only with yourself, never with other people.
          </Explain>
        </>
      );
    }

    case "stress":
    case "bodyBattery":
    case "restingHr":
    case "steps": {
      const { daily } = await getHealthSeries(userId, days);
      const cfg = {
        stress: { key: "stress", name: "Avg stress", unit: "", pair: facts.recovery.stress, better: "down" },
        bodyBattery: {
          key: "bbHigh",
          name: "Body Battery high",
          unit: "",
          pair: facts.recovery.bodyBattery,
          better: "up",
        },
        restingHr: {
          key: "restingHr",
          name: "Resting HR",
          unit: " bpm",
          pair: facts.recovery.restingHr,
          better: "down",
        },
        steps: { key: "steps", name: "Steps", unit: "", pair: facts.steps.avg, better: "up" },
      }[detail];
      const key = cfg.key as "stress" | "bbHigh" | "restingHr" | "steps";
      const { min, max } = extremes(daily, key);
      const fmt = (v: number | null | undefined) =>
        v == null
          ? "—"
          : detail === "steps"
            ? Math.round(v).toLocaleString("en-US")
            : `${v.toFixed(detail === "restingHr" ? 1 : 0)}${cfg.unit}`;
      const best = cfg.better === "down" ? min : max;
      const worst = cfg.better === "down" ? max : min;
      const extra =
        detail === "steps"
          ? { label: "Days over 10k", value: String(daily.filter((d) => (d.steps ?? 0) >= 10_000).length) }
          : detail === "bodyBattery"
            ? { label: "Avg low", value: num(avg(daily.map((d) => d.bbLow))) }
            : null;
      return (
        <>
          <FactGrid>
            <Fact label="Daily average" value={fmt(cfg.pair.current)} detail={before(fmt(cfg.pair.previous))} />
            <Fact label="Best day" value={fmt(best?.value)} detail={best ? formatDay(best.day) : undefined} />
            <Fact label="Toughest day" value={fmt(worst?.value)} detail={worst ? formatDay(worst.day) : undefined} />
            {extra && <Fact label={extra.label} value={extra.value} />}
          </FactGrid>
          <PanelSection title={weekly && detail === "steps" ? "Daily average per week" : "Day by day"}>
            {detail === "steps" ? (
              <DailyBars
                data={weekly ? weeklyAverages(daily, ["steps"]) : daily}
                dataKey="steps"
                name="Steps"
                weekly={weekly}
              />
            ) : detail === "bodyBattery" ? (
              <TrendChart
                data={daily}
                domain={[0, 100]}
                height={240}
                series={[
                  { key: "bbHigh", name: "High" },
                  { key: "bbLow", name: "Low", color: "#8a8a8a", dashed: true },
                ]}
              />
            ) : (
              <AreaTrend data={daily} dataKey={key} name={cfg.name} unit={cfg.unit} height={240} />
            )}
          </PanelSection>
          <Explain>
            {
              {
                stress:
                  "Garmin estimates stress (0–100) from heart rate variability through the day; training also counts as stress. Lower daily averages mean more time relaxed.",
                bodyBattery:
                  "Body Battery (0–100) is your energy reserve: it charges with sleep and rest and drains with activity and stress. A high that stays under ~50 means you're not fully recharging.",
                restingHr:
                  "Your lowest sustained heart rate each day. Over months, a lower resting HR usually means better aerobic fitness; a rise of 5+ bpm for a few days can signal fatigue, illness or poor sleep.",
                steps:
                  "All steps over each day, training included. Daily movement outside training helps recovery and general health.",
              }[detail]
            }
          </Explain>
        </>
      );
    }

    case "load": {
      const series = await getLoadSeries(userId, days);
      const ratio = loadRatio(facts.load.acuteNow, facts.load.chronicNow);
      const trend = loadTrend(facts.load.acuteNow, facts.load.acuteBefore);
      return (
        <>
          <FactGrid>
            <Fact label="State" value={ratio.band} />
            <Fact
              label="Ratio"
              value={ratio.ratio == null ? "—" : ratio.ratio.toFixed(2)}
              detail="Productive 0.8–1.3"
            />
            <Fact label="Trend" value={trend.label} />
            <Fact label="Last 7 days" value={Math.round(facts.load.acuteNow).toString()} />
            <Fact label="Usual week" value={Math.round(facts.load.chronicNow / 4).toString()} detail="28-day average" />
          </FactGrid>
          <PanelSection title="7-day load vs usual week">
            <AreaTrend
              data={series.map((d) => ({ day: d.day, acute: d.acute, usual: d.chronic / 4 }))}
              dataKey="acute"
              name="Last 7 days"
              reference={{ key: "usual", name: "Usual week" }}
              height={220}
            />
          </PanelSection>
          <PanelSection title="Daily load">
            <DailyBars data={series} dataKey="load" name="Load" />
          </PanelSection>
          <Explain>
            Load is Garmin's training load per activity (based on EPOC). The ratio compares your last 7 days with your
            usual week over 28 days: 0.8–1.3 builds fitness safely, under 0.8 you're detraining or tapering, and over
            1.5 the jump is big enough to raise injury risk.
          </Explain>
        </>
      );
    }

    case "trainingTime": {
      const volume = await getWeeklyVolume(userId, days);
      const { rows, sports } = volumeRows(volume);
      const total = facts.training.reduce((s, t) => s + t.perWeek.current, 0);
      const totalBefore = facts.training.reduce((s, t) => s + t.perWeek.previous, 0);
      return (
        <>
          <FactGrid>
            <Fact label="Per week" value={hours(total)} detail={before(hours(totalBefore))} />
            <Fact label="In the period" value={hours((total * days) / 7)} />
            <Fact label="Sports" value={String(sportSegments(facts).length)} />
          </FactGrid>
          <PanelSection title="Split by sport">
            <SegmentedBar segments={sportSegments(facts)} label="Training time by sport" />
          </PanelSection>
          <PanelSection title="Per week">
            <VolumeChart data={rows} sports={sports} />
          </PanelSection>
          <PanelSection title="Per sport, per week">
            <div className="tabular flex flex-col text-[13px]">
              {SPORT_ORDER.flatMap((s) => {
                const t = facts.training.find((x) => x.sport === s);
                if (!t || (t.perWeek.current === 0 && t.perWeek.previous === 0)) return [];
                const change = compare(t.perWeek.current, t.perWeek.previous, "none", 0.05);
                return [
                  <div key={s} className="flex items-center gap-3 border-t border-border py-2">
                    <span className="flex-1">{sportLabel[s]}</span>
                    <span>{hours(t.perWeek.current)}</span>
                    <span className="w-28 text-right text-muted">
                      {change.direction === "flat"
                        ? "same"
                        : `${change.direction === "up" ? "+" : "−"}${hours(Math.abs(change.delta ?? 0))} vs before`}
                    </span>
                  </div>,
                ];
              })}
            </div>
          </PanelSection>
        </>
      );
    }

    case "zones": {
      const mix = await getZoneMix(userId, days);
      const easy = (mix[0]?.current ?? 0) + (mix[1]?.current ?? 0);
      return (
        <>
          <FactGrid>
            <Fact label="Easy (Z1–Z2)" value={`${Math.round(easy)}%`} detail="Target ~80%" />
            <Fact label="Hard (Z4–Z5)" value={`${Math.round((mix[3]?.current ?? 0) + (mix[4]?.current ?? 0))}%`} />
            <Fact label="Time with HR" value={hours(mix.reduce((s, z) => s + z.currentHours, 0))} />
          </FactGrid>
          <PanelSection title="Zone mix">
            <ZoneRadar data={mix} currentLabel="This period" previousLabel="Previous period" />
          </PanelSection>
          <PanelSection title="Time per zone">
            <div className="tabular flex flex-col text-[13px]">
              {mix.map((z) => (
                <div key={z.zone} className="flex items-center gap-3 border-t border-border py-2">
                  <span className="flex-1">{z.zone}</span>
                  <span>{hours(z.currentHours)}</span>
                  <span className="w-14 text-right">{Math.round(z.current)}%</span>
                  <span className="w-24 text-right text-muted">before {Math.round(z.previous)}%</span>
                </div>
              ))}
            </div>
          </PanelSection>
          <Explain>
            Most endurance coaches aim for roughly 80% of training time easy (Z1–Z2) and 20% moderate to hard. Too much
            time in Z3 (&ldquo;grey zone&rdquo;) tires you without the benefits of either easy or truly hard work.
          </Explain>
        </>
      );
    }

    case "vo2": {
      const series = await getVo2Series(userId, Math.max(days, 182));
      const run = series.filter((r) => r.generic != null);
      const bike = series.filter((r) => r.cycling != null);
      const runChange = run.length > 1 ? (run.at(-1)?.generic ?? 0) - (run[0]?.generic ?? 0) : null;
      return (
        <>
          <FactGrid>
            <Fact
              label="Running"
              value={num(run.at(-1)?.generic, 1)}
              detail={run.at(-1) ? formatDay(run.at(-1)?.day ?? "") : undefined}
            />
            <Fact
              label="Cycling"
              value={num(bike.at(-1)?.cycling, 1)}
              detail={bike.at(-1) ? formatDay(bike.at(-1)?.day ?? "") : undefined}
            />
            <Fact
              label="Running change"
              value={runChange == null ? "—" : `${runChange >= 0 ? "+" : "−"}${Math.abs(runChange).toFixed(1)}`}
              detail="Over the chart"
            />
          </FactGrid>
          <PanelSection title="Estimates">
            <TrendChart
              data={series}
              height={240}
              series={[
                { key: "generic", name: "Running", digits: 1 },
                { key: "cycling", name: "Cycling", color: "#8a8a8a", dashed: true, digits: 1 },
              ]}
            />
          </PanelSection>
          <Explain>
            VO2 max (ml/kg/min) is the most oxygen your body can use; Garmin estimates it from heart rate against pace
            or power. It moves slowly: a rise of 1–2 points over a few months is real progress, and heat, fatigue or
            hilly runs can dip it temporarily.
          </Explain>
        </>
      );
    }
  }
}
