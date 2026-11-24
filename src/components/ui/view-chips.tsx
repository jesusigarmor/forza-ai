import Link from "next/link";
import { Fragment } from "react";
import { chipClass, type ViewChip } from "./chip-class";

/** Chips separated into groups; a labelled single-view group shows the group label. */
export type { ViewChip };
export type ViewChipGroup = { label?: string; views: ViewChip[] };

/** Linear-style view switcher: one line of chips in the page header. */
export function ViewChips({
  groups,
  current,
  label,
  scroll = true,
}: {
  groups: ViewChipGroup[];
  current: string;
  label: string;
  /** false keeps the scroll position (tabs inside one page) */
  scroll?: boolean;
}) {
  return (
    <nav aria-label={label} className="max-w-full">
      <div className="flex flex-wrap items-center gap-1.5">
        {groups.map((g, i) => {
          const first = g.views[0];
          if (!first) return null;
          return (
            <Fragment key={g.label ?? first.key}>
              {i > 0 && <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-border" />}
              {g.views.map((v) => (
                <Link
                  key={v.key}
                  href={v.href}
                  scroll={scroll}
                  aria-current={v.key === current ? "page" : undefined}
                  className={chipClass(v.key === current)}
                >
                  {v.icon}
                  {g.label ?? v.label}
                  {v.detail && v.key === current && <span className="text-muted">: {v.detail}</span>}
                </Link>
              ))}
            </Fragment>
          );
        })}
      </div>
    </nav>
  );
}
