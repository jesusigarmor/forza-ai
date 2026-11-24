import { DailyTable } from "@/components/data-table/daily-table";
import { DataChips, DataFilters } from "@/components/data-table/data-chips";
import { LinkButton } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/primitives";
import { type DailyTableKey, dailyPrefsSchema, dailyQuerySchema } from "@/lib/tables/daily";
import { requireUser } from "@/server/auth/session";
import { listDailyTable } from "@/server/services/daily-tables";
import { getViewPrefs } from "@/server/services/view-prefs";
import { saveDailyPrefs } from "./actions";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Shared server page for the day-based tables. */
export async function DailyTablePage({
  tableKey,
  title,
  dayLabel,
  searchParams,
}: {
  tableKey: DailyTableKey;
  title: string;
  dayLabel: string;
  searchParams: SearchParams;
}) {
  const { user } = await requireUser();
  const raw = await searchParams;
  const query = dailyQuerySchema.parse(
    Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])),
  );
  const prefs = await getViewPrefs(user.id, tableKey, dailyPrefsSchema);
  const { rows, total, groups, grouped } = await listDailyTable(tableKey, user.id, query, prefs.group);
  // No rows in this range: check whether there's any data at all before showing the "connect" card.
  const neverSynced =
    total === 0 && (await listDailyTable(tableKey, user.id, { ...query, range: "all", page: 1 }, "none")).total === 0;

  return (
    <>
      {neverSynced ? (
        <>
          <PageHeader trail={["Data"]} nav={<DataChips current={tableKey} range={query.range} />} />
          <div className="mx-auto w-full max-w-[720px] px-6 py-10">
            <Card className="flex flex-col items-start gap-3 p-6">
              <h1 className="text-xl font-semibold">No {title.toLowerCase()} data yet</h1>
              <p className="text-sm text-muted">Connect Garmin and run a sync to see it here.</p>
              <LinkButton href="/account/connectors">Go to Connectors</LinkButton>
            </Card>
          </div>
        </>
      ) : (
        <DailyTable
          header={{
            trail: ["Data"],
            nav: <DataChips current={tableKey} range={query.range} />,
            filters: <DataFilters current={tableKey} range={query.range} />,
          }}
          tableKey={tableKey}
          dayLabel={dayLabel}
          rows={rows}
          total={total}
          groups={groups}
          grouped={grouped}
          query={query}
          prefs={prefs}
          onSavePrefs={saveDailyPrefs.bind(null, tableKey)}
        />
      )}
    </>
  );
}
