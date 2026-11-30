import type { Metadata } from "next";
import { ActivitiesTable } from "@/components/data-table/activities-table";
import { DataChips, DataFilters } from "@/components/data-table/data-chips";
import { LinkButton } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/primitives";
import { activityPrefsSchema, activityQuerySchema } from "@/lib/tables/activities";
import { requireUser } from "@/server/auth/session";
import { getActivity, listActivities } from "@/server/services/activities";
import { getAthleteProfile } from "@/server/services/users";
import { getViewPrefs } from "@/server/services/view-prefs";
import { saveActivityPrefs } from "./actions";
import { ActivityPanel } from "./activity-panel";

export const metadata: Metadata = { title: "Activities" };

export default async function ActivitiesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user } = await requireUser();
  const raw = await searchParams;
  const query = activityQuerySchema.parse(
    Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])),
  );

  const [prefs, profile] = await Promise.all([
    getViewPrefs(user.id, "activities", activityPrefsSchema),
    getAthleteProfile(user.id),
  ]);
  const units = profile?.units ?? "metric";
  const [{ rows, total, groups, grouped }, selected] = await Promise.all([
    listActivities(user.id, query, prefs.group),
    query.selected ? getActivity(user.id, query.selected) : null,
  ]);

  // Links that keep the current filters while changing the selection.
  const keep = new URLSearchParams(
    Object.entries(raw).flatMap(([k, v]) => (typeof v === "string" && k !== "selected" ? [[k, v]] : [])),
  );
  const closeHref = `/data/activities${keep.size ? `?${keep}` : ""}`;

  // No rows: only show the "connect" card when the user has no activities at all (not just none matching filters).
  const emptyLibrary =
    total === 0 &&
    (await listActivities(user.id, { ...query, q: "", sport: [], range: "all", page: 1 }, "none")).total === 0;

  return (
    <>
      {emptyLibrary ? (
        <>
          <PageHeader
            trail={["Data"]}
            nav={<DataChips current="activities" range={query.range} sport={query.sport} />}
          />
          <div className="mx-auto w-full max-w-[720px] px-6 py-10">
            <Card className="flex flex-col items-start gap-3 p-6">
              <h1 className="text-xl font-semibold">No activities yet</h1>
              <p className="text-sm text-muted">Connect Garmin and run a sync to see your activities here.</p>
              <LinkButton href="/account/connectors">Go to Connectors</LinkButton>
            </Card>
          </div>
        </>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <ActivitiesTable
            header={{
              trail: ["Data"],
              nav: <DataChips current="activities" range={query.range} sport={query.sport} />,
              filters: <DataFilters current="activities" range={query.range} sport={query.sport} />,
            }}
            rows={rows}
            total={total}
            groups={groups}
            grouped={grouped}
            query={query}
            prefs={prefs}
            units={units}
            onSavePrefs={saveActivityPrefs}
          />
          {selected && (
            <aside
              aria-label="Activity details"
              className="w-full shrink-0 border-separator max-lg:border-t lg:sticky lg:top-0 lg:h-dvh lg:w-[400px] lg:overflow-y-auto lg:border-l"
            >
              <ActivityPanel activity={selected} units={units} closeHref={closeHref} />
            </aside>
          )}
        </div>
      )}
    </>
  );
}
