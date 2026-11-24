/** One whole split into parts (≤ 6), read at a glance: a tall segmented bar with a legend. */
import type { LucideIcon } from "lucide-react";

export type Segment = { key: string; label: string; value: number; color: string; detail?: string; icon?: LucideIcon };

/** Light fills get dark text, dark fills get white text. */
function textOn(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16);
  const luminance = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return luminance > 0.55 ? "#0a0a0a" : "#fafafa";
}

export function SegmentedBar({ segments, label }: { segments: Segment[]; label: string }) {
  const parts = segments.filter((s) => s.value > 0);
  const total = parts.reduce((sum, s) => sum + s.value, 0);
  if (!total) return <p className="text-sm text-muted">No data in this period.</p>;
  return (
    <div className="flex flex-col gap-3">
      <div role="img" aria-label={label} className="flex h-7 w-full gap-0.5">
        {parts.map((s) => {
          const share = (s.value / total) * 100;
          return (
            <div
              key={s.key}
              title={`${s.label}: ${Math.round(share)}%`}
              className="flex min-w-0 items-center overflow-hidden rounded-[4px] px-2 text-xs font-medium tabular"
              style={{ width: `${share}%`, background: s.color, color: textOn(s.color) }}
            >
              {s.icon && share >= 6 && <s.icon className="mr-1.5 size-3.5 shrink-0" aria-hidden="true" />}
              {share >= 9 ? `${Math.round(share)}%` : ""}
            </div>
          );
        })}
      </div>
      <ul className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-2">
        {parts.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} />
            {s.icon && <s.icon className="size-3.5 shrink-0 text-muted" aria-hidden="true" />}
            <span className="text-muted">{s.label}</span>
            <span className="ml-auto tabular">{s.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
