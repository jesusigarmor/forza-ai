import { AreaTrend, DailyBars, StackedBars, TrendChart, VolumeChart, ZoneRadar } from "@/components/charts/charts";
import { SegmentedBar } from "@/components/charts/segmented-bar";
import { InfoTip } from "@/components/ui/info-tip";
import { SPORT_ICON } from "@/components/ui/sport-icon";
import {
  type DashboardRange,
  PREVIOUS_PHRASE,
  RANGE_PHRASE,
  SLEEP_STAGES,
  SPORT_SHADES,
  weeklyAverages,
} from "@/lib/dashboard";
import { formatHours, type SportKey, sportLabel } from "@/lib/format";
import {
  getHealthSeries,
  getLoadSeries,
  getVo2Series,
  getWeeklyVolume,
  getZoneMix,
  type OverviewFacts,
} from "@/server/services/dashboard";
import { ChartCard, type DashParams, dashHref } from "./shared";

export const SPORT_ORDER: SportKey[] = ["run", "bike", "swim", "strength", "other"];
const hours = (h: number) => formatHours(h * 3600);

/** Pivot weekly volume rows into chart rows: { week, run: h, bike: h, … }. */
export function volumeRows(volume: Awaited<ReturnType<typeof getWeeklyVolume>>) {
  const weeks = new Map<string, Record<string, number | string>>();
  for (const v of volume) {
    const row = weeks.get(v.week) ?? { week: v.week };
    row[v.sport] = Math.round(v.hours * 10) / 10;
    weeks.set(v.week, row);
  }
  const sports = SPORT_ORDER.filter((s) => volume.some((v) => v.sport === s));
  return { rows: [...weeks.values()], sports };
}

export function sportSegments(facts: OverviewFacts) {
  return SPORT_ORDER.flatMap((s) => {
    const t = facts.training.find((x) => x.sport === s);
    return t && t.perWeek.current > 0
      ? [
          {
            key: s,
            label: sportLabel[s],
            value: t.perWeek.current,
            color: SPORT_SHADES[s] ?? "#525252",
            icon: SPORT_ICON[s],
            detail: `${hours(t.perWeek.current)} / week`,
          },
        ]
      : [];
  });
}

type TabProps = { userId: string; days: number; range: DashboardRange; params: DashParams };

export async function HealthTab({ userId, days, params }: TabProps) {
  const { hrv, sleep, daily } = await getHealthSeries(userId, days);
  const weekly = days > 90;
  const sleepRows = weekly ? weeklyAverages(sleep, ["deep", "rem", "light", "awake"]) : sleep;
  const stepRows = weekly ? weeklyAverages(daily, ["steps"]) : daily;
  const detail = (key: string) => dashHref(params, { detail: key });

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <ChartCard
        className="xl:col-span-2"
        title="HRV"
        subtitle="Overnight average against your baseline range"
        detailHref={detail("hrv")}
        help={
          <InfoTip
            label="HRV"
            text="Heart rate variability each night against your personal baseline (grey band). Inside the band means normal recovery; below it often follows hard training, poor sleep, alcohol or illness."
          />
        }
      >
        <AreaTrend
          data={hrv}
          dataKey="value"
          name="HRV"
          unit=" ms"
          band={{ low: "low", high: "high", name: "Baseline" }}
        />
      </ChartCard>
      <ChartCard
        title="Sleep"
        subtitle={weekly ? "Average night per week, by stage" : "Hours per night, by stage"}
        detailHref={detail("sleep")}
        help={
          <InfoTip label="Sleep" text="Time in each sleep stage per night. Deep and REM are the most restorative." />
        }
      >
        <StackedBars data={sleepRows} parts={[...SLEEP_STAGES]} unit=" h" weekly={weekly} />
      </ChartCard>
      <ChartCard
        title="Resting heart rate"
        subtitle="Beats per minute"
        detailHref={detail("restingHr")}
        help={
          <InfoTip
            label="Resting heart rate"
            text="Lowest sustained heart rate each day. Trending down over months usually means better fitness; a sudden rise can signal fatigue or illness."
          />
        }
      >
        <AreaTrend data={daily} dataKey="restingHr" name="Resting HR" unit=" bpm" height={240} />
      </ChartCard>
      <ChartCard
        title="Stress and Body Battery"
        subtitle="Daily average stress and Body Battery high"
        detailHref={detail("stress")}
        help={
          <InfoTip
            label="Stress and Body Battery"
            text="Average stress (dashed, lower is calmer) and the day's highest Body Battery (solid, energy reserve). Both 0–100."
          />
        }
      >
        <TrendChart
          data={daily}
          height={240}
          domain={[0, 100]}
          series={[
            { key: "bbHigh", name: "Body Battery high" },
            { key: "stress", name: "Avg stress", color: "#8a8a8a", dashed: true },
          ]}
        />
      </ChartCard>
      <ChartCard
        title="Steps"
        subtitle={weekly ? "Daily average per week" : "Steps per day"}
        detailHref={detail("steps")}
        help={<InfoTip label="Steps" text="Steps counted over each whole day." />}
      >
        <DailyBars data={stepRows} dataKey="steps" name="Steps" weekly={weekly} />
      </ChartCard>
    </div>
  );
}

export async function TrainingTab({ userId, days, range, params, facts }: TabProps & { facts: OverviewFacts }) {
  const [load, volume, zones, vo2] = await Promise.all([
    getLoadSeries(userId, days),
    getWeeklyVolume(userId, days),
    getZoneMix(userId, days),
    getVo2Series(userId, Math.max(days, 182)),
  ]);
  const { rows, sports } = volumeRows(volume);
  const detail = (key: string) => dashHref(params, { detail: key });

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <ChartCard
        className="xl:col-span-2"
        title="Training load"
        subtitle="7-day load against your usual week"
        detailHref={detail("load")}
        help={
          <InfoTip
            label="Training load"
            text="Solid area: total load of the last 7 days. Dashed: your usual week (28-day average). When the area climbs well above the dashed line, load is ramping up fast."
          />
        }
      >
        <AreaTrend
          data={load.map((d) => ({ day: d.day, acute: d.acute, usual: d.chronic / 4 }))}
          dataKey="acute"
          name="Last 7 days"
          reference={{ key: "usual", name: "Usual week" }}
        />
      </ChartCard>
      <ChartCard
        title="Time by sport"
        subtitle={`Share of your training, ${RANGE_PHRASE[range]}`}
        detailHref={detail("trainingTime")}
        help={<InfoTip label="Time by sport" text="How your training hours split across sports in this period." />}
      >
        <SegmentedBar segments={sportSegments(facts)} label="Training time by sport" />
        <VolumeChart data={rows} sports={sports} />
      </ChartCard>
      <ChartCard
        title="Heart rate zone mix"
        subtitle={`${RANGE_PHRASE[range]} vs ${PREVIOUS_PHRASE[range]}`}
        detailHref={detail("zones")}
        help={
          <InfoTip
            label="Heart rate zone mix"
            text="Share of training time in each zone, easy (Z1) to maximal (Z5). A shape leaning to Z1–Z2 is the classic 80/20 endurance mix."
          />
        }
      >
        <ZoneRadar data={zones} currentLabel="This period" previousLabel="Previous period" />
      </ChartCard>
      <ChartCard
        className="xl:col-span-2"
        title="VO2 max"
        subtitle="Estimated aerobic fitness, ml/kg/min (at least 6 months)"
        detailHref={detail("vo2")}
        help={
          <InfoTip
            label="VO2 max"
            text="Garmin's estimate of your maximum oxygen uptake. Running (solid) updates after outdoor runs; cycling (dashed) after rides with power. Rising means fitter."
          />
        }
      >
        <TrendChart
          data={vo2}
          height={220}
          series={[
            { key: "generic", name: "Running", digits: 1 },
            { key: "cycling", name: "Cycling", color: "#8a8a8a", dashed: true, digits: 1 },
          ]}
        />
      </ChartCard>
    </div>
  );
}
