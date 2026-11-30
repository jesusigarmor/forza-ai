"use client";

/**
 * Grayscale charts (approved design: color only on tag dots). Built on Recharts.
 * Data comes from server components as plain props.
 */
import { useId } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SPORT_SHADES } from "@/lib/dashboard";

const axis = { stroke: "#525252", fontSize: 11, tickLine: false, axisLine: false } as const;
const grid = <CartesianGrid stroke="#262626" vertical={false} />;
const tooltipStyle = {
  contentStyle: {
    background: "#1f1f1f",
    border: "1px solid #2e2e2e",
    borderRadius: 10,
    fontSize: 12,
    color: "#fafafa",
  },
  labelStyle: { color: "#a1a1a1", marginBottom: 4 },
  itemStyle: { color: "#fafafa", padding: 0 },
  cursor: { fill: "rgba(255,255,255,0.04)" },
} as const;

const legend = (
  <Legend
    verticalAlign="top"
    align="right"
    height={28}
    iconType="circle"
    iconSize={8}
    wrapperStyle={{ fontSize: 12, color: "#a1a1a1" }}
  />
);

const shortDay = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const fmt =
  (digits = 0) =>
  (v: unknown) =>
    typeof v === "number" ? v.toFixed(digits) : String(v ?? "—");

type XMode = "day" | "hour";
/** Axis/tooltip labels: "12 Nov" for days, "14:00" for hours. */
const xTick = (x: XMode) => (v: unknown) => (x === "hour" ? `${String(v).padStart(2, "0")}:00` : shortDay(String(v)));

const dayLabel = (weekly?: boolean) => (l: unknown) =>
  weekly ? `Week of ${shortDay(String(l))}` : shortDay(String(l));

/** Unique, CSS-safe id for SVG gradients. */
function useGradientId() {
  return `g${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

function Frame({ height = 200, children }: { height?: number; children: React.ReactElement }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

/** Stacked weekly hours per sport. */
export function VolumeChart({ data, sports }: { data: Array<Record<string, number | string>>; sports: string[] }) {
  return (
    <Frame>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
        {grid}
        <XAxis dataKey="week" tickFormatter={shortDay} {...axis} />
        <YAxis {...axis} tickFormatter={(v) => `${v}h`} />
        <Tooltip
          {...tooltipStyle}
          labelFormatter={(l) => `Week of ${shortDay(String(l))}`}
          formatter={(v, n) => [`${fmt(1)(v)} h`, n]}
        />
        {sports.map((s, i) => (
          <Bar
            key={s}
            dataKey={s}
            stackId="v"
            fill={SPORT_SHADES[s] ?? "#525252"}
            radius={i === sports.length - 1 ? [6, 6, 0, 0] : 0}
            maxBarSize={40}
          />
        ))}
      </BarChart>
    </Frame>
  );
}

export type TrendSeries = {
  key: string;
  name: string;
  color?: string;
  dashed?: boolean;
  digits?: number;
  unit?: string;
};

/** Line trend over days, with an optional shaded band (e.g. HRV baseline). */
export function TrendChart({
  data,
  series,
  band,
  height = 200,
  domain,
  x = "day",
}: {
  data: Array<Record<string, number | string | null>>;
  series: TrendSeries[];
  band?: { low: string; high: string; name: string };
  height?: number;
  domain?: [number | "auto", number | "auto"];
  /** "day": rows keyed by YYYY-MM-DD in `day`; "hour": rows keyed by hour (0–23) in `hour` */
  x?: XMode;
}) {
  const rows: Array<Record<string, unknown>> = band
    ? data.map((d) => ({
        ...d,
        band: d[band.low] != null && d[band.high] != null ? [d[band.low], d[band.high]] : null,
      }))
    : data;
  return (
    <Frame height={height}>
      <ComposedChart data={rows} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
        {grid}
        <XAxis dataKey={x} tickFormatter={xTick(x)} minTickGap={24} {...axis} />
        <YAxis {...axis} domain={domain ?? ["auto", "auto"]} />
        <Tooltip
          {...tooltipStyle}
          labelFormatter={xTick(x)}
          formatter={(v, n) => {
            const s = series.find((x) => x.name === n);
            const name = String(n ?? "");
            if (Array.isArray(v)) return [`${fmt()(v[0])}–${fmt()(v[1])}`, name];
            return [`${fmt(s?.digits ?? 0)(v)}${s?.unit ?? ""}`, name];
          }}
        />
        {band && <Area dataKey="band" name={band.name} fill="#262626" stroke="none" isAnimationActive={false} />}
        {series.map((s) => (
          <Line
            key={s.key}
            dataKey={s.key}
            name={s.name}
            stroke={s.color ?? "#fafafa"}
            strokeWidth={2}
            strokeDasharray={s.dashed ? "4 4" : undefined}
            dot={false}
            connectNulls
          />
        ))}
      </ComposedChart>
    </Frame>
  );
}

/** Simple daily bars (e.g. steps, sleep hours). */
export function DailyBars({
  data,
  dataKey,
  name,
  unit = "",
  digits = 0,
  weekly,
  x = "day",
  height,
}: {
  data: Array<Record<string, number | string | null>>;
  dataKey: string;
  name: string;
  unit?: string;
  digits?: number;
  /** Rows are weekly averages (long ranges) */
  weekly?: boolean;
  x?: XMode;
  height?: number;
}) {
  return (
    <Frame height={height}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
        {grid}
        <XAxis dataKey={x} tickFormatter={xTick(x)} minTickGap={24} {...axis} />
        <YAxis {...axis} />
        <Tooltip
          {...tooltipStyle}
          labelFormatter={x === "hour" ? xTick(x) : dayLabel(weekly)}
          formatter={(v) => [`${fmt(digits)(v)}${unit}`, weekly ? `${name} (daily avg)` : name]}
        />
        <Bar dataKey={dataKey} name={name} fill="#a3a3a3" radius={[3, 3, 0, 0]} maxBarSize={14} />
      </BarChart>
    </Frame>
  );
}

/**
 * Single-series area trend with a soft gradient, an optional shaded band (e.g. HRV baseline)
 * and an optional dashed reference line in the same unit (e.g. your usual week).
 */
export function AreaTrend({
  data,
  dataKey,
  name,
  unit = "",
  digits = 0,
  band,
  reference,
  height = 260,
}: {
  data: Array<Record<string, number | string | null>>;
  dataKey: string;
  name: string;
  unit?: string;
  digits?: number;
  band?: { low: string; high: string; name: string };
  reference?: { key: string; name: string };
  height?: number;
}) {
  const id = useGradientId();
  const rows: Array<Record<string, unknown>> = band
    ? data.map((d) => ({
        ...d,
        band: d[band.low] != null && d[band.high] != null ? [d[band.low], d[band.high]] : null,
      }))
    : data;
  const withLegend = Boolean(band || reference);
  return (
    <Frame height={height}>
      <ComposedChart data={rows} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fafafa" stopOpacity={0.32} />
            <stop offset="100%" stopColor="#fafafa" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        {grid}
        {withLegend && legend}
        <XAxis dataKey="day" tickFormatter={shortDay} minTickGap={32} {...axis} />
        <YAxis {...axis} domain={["auto", "auto"]} />
        <Tooltip
          {...tooltipStyle}
          cursor={{ stroke: "#525252", strokeWidth: 1 }}
          labelFormatter={dayLabel()}
          formatter={(v, n) => {
            if (Array.isArray(v)) return [`${fmt()(v[0])}–${fmt()(v[1])}${unit}`, String(n)];
            return [`${fmt(digits)(v)}${unit}`, String(n)];
          }}
        />
        {band && (
          <Area
            dataKey="band"
            name={band.name}
            fill="#2a2a2a"
            stroke="none"
            isAnimationActive={false}
            legendType="square"
          />
        )}
        <Area
          dataKey={dataKey}
          name={name}
          type="monotone"
          stroke="#fafafa"
          strokeWidth={2}
          fill={`url(#${id})`}
          connectNulls
          dot={false}
          activeDot={{ r: 4, stroke: "#171717", strokeWidth: 2 }}
        />
        {reference && (
          <Line
            dataKey={reference.key}
            name={reference.name}
            type="monotone"
            stroke="#8a8a8a"
            strokeWidth={2}
            strokeDasharray="4 4"
            dot={false}
            connectNulls
          />
        )}
      </ComposedChart>
    </Frame>
  );
}

export type StackPart = { key: string; name: string; color: string };

/** Stacked bars over days (or weeks), e.g. sleep stages per night. */
export function StackedBars({
  data,
  parts,
  unit = "",
  digits = 1,
  weekly,
  height = 240,
}: {
  data: Array<Record<string, number | string | null>>;
  parts: StackPart[];
  unit?: string;
  digits?: number;
  weekly?: boolean;
  height?: number;
}) {
  return (
    <Frame height={height}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
        {grid}
        {legend}
        <XAxis dataKey="day" tickFormatter={shortDay} minTickGap={24} {...axis} />
        <YAxis {...axis} tickFormatter={(v) => `${v}${unit.trim()}`} />
        <Tooltip
          {...tooltipStyle}
          labelFormatter={dayLabel(weekly)}
          formatter={(v, n) => [`${fmt(digits)(v)}${unit}`, n]}
        />
        {parts.map((p, i) => (
          <Bar
            key={p.key}
            dataKey={p.key}
            name={p.name}
            stackId="s"
            fill={p.color}
            stroke="#171717"
            strokeWidth={1}
            radius={i === parts.length - 1 ? [4, 4, 0, 0] : 0}
            maxBarSize={24}
          />
        ))}
      </BarChart>
    </Frame>
  );
}

/** Time-in-zone mix as a radar: this period (filled) vs the previous one (dashed outline). */
export function ZoneRadar({
  data,
  currentLabel,
  previousLabel,
}: {
  data: Array<{ zone: string; current: number; previous: number }>;
  currentLabel: string;
  previousLabel: string;
}) {
  return (
    <Frame height={280}>
      <RadarChart data={data} outerRadius="72%" margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
        <PolarGrid stroke="#2e2e2e" />
        <PolarAngleAxis dataKey="zone" tick={{ fill: "#a1a1a1", fontSize: 12 }} />
        {legend}
        <Tooltip {...tooltipStyle} formatter={(v, n) => [`${fmt()(v)}%`, n]} />
        <Radar
          dataKey="previous"
          name={previousLabel}
          stroke="#8a8a8a"
          strokeDasharray="4 4"
          strokeWidth={1.5}
          fill="none"
          isAnimationActive={false}
        />
        <Radar
          dataKey="current"
          name={currentLabel}
          stroke="#fafafa"
          strokeWidth={2}
          fill="#fafafa"
          fillOpacity={0.18}
        />
      </RadarChart>
    </Frame>
  );
}
