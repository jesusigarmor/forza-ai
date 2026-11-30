import type { Metadata } from "next";
import Link from "next/link";
import { DataChips } from "@/components/data-table/data-chips";
import { InfoTip } from "@/components/ui/info-tip";
import { Card, PageHeader, Tag, type TagTone } from "@/components/ui/primitives";
import { formatDay, formatDuration } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { getSyncHistory } from "@/server/sync/engine";

export const metadata: Metadata = { title: "Sync history" };

const PAGE_SIZE = 50;
const STATUS: Record<string, { tone: TagTone; label: string }> = {
  running: { tone: "info", label: "Running" },
  done: { tone: "success", label: "Done" },
  failed: { tone: "danger", label: "Failed" },
};
const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function SyncHistoryPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { user } = await requireUser();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const { runs, total } = await getSyncHistory(user.id, page, PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader trail={["Data"]} nav={<DataChips current="sync" range="12w" />} />
      {total === 0 ? (
        <div className="mx-auto w-full max-w-[720px] px-6 py-10">
          <Card className="flex flex-col gap-2 p-6">
            <h1 className="text-xl font-semibold">No syncs yet</h1>
            <p className="text-sm text-muted">Every import from Garmin will be listed here with its result.</p>
          </Card>
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          <div className="overflow-x-auto">
            <table className="tabular w-full border-collapse text-[13px]">
              <thead>
                <tr className="text-left text-xs text-subtle">
                  <th className="h-9 px-3.5 font-medium">Started</th>
                  <th className="px-3.5 font-medium">
                    <span className="inline-flex items-center gap-1">
                      Type
                      <InfoTip
                        side="bottom"
                        label="Type"
                        text="History: the first import (or going further back). Update: what's new since the last sync."
                      />
                    </span>
                  </th>
                  <th className="px-3.5 font-medium">Status</th>
                  <th className="px-3.5 font-medium">Dates covered</th>
                  <th className="px-3.5 text-right font-medium">Progress</th>
                  <th className="px-3.5 text-right font-medium">Items</th>
                  <th className="px-3.5 text-right font-medium">Took</th>
                  <th className="px-3.5 font-medium">Details</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => {
                  const status = STATUS[run.status] ?? { tone: "neutral" as const, label: run.status };
                  const seconds = run.finishedAt ? (run.finishedAt.getTime() - run.startedAt.getTime()) / 1000 : null;
                  return (
                    <tr key={run.id} className="border-t border-[#1c1c1c] align-top hover:bg-[#121212]">
                      <td className="h-[38px] px-3.5 whitespace-nowrap text-muted">{when.format(run.startedAt)}</td>
                      <td className="px-3.5 whitespace-nowrap">{run.kind === "backfill" ? "History" : "Update"}</td>
                      <td className="px-3.5 py-2 whitespace-nowrap">
                        <Tag tone={status.tone}>{status.label}</Tag>
                      </td>
                      <td className="px-3.5 whitespace-nowrap text-muted">
                        {run.from && run.to ? `${formatDay(run.from)} → ${formatDay(run.to)}` : "—"}
                      </td>
                      <td className="px-3.5 text-right whitespace-nowrap">
                        {run.chunksDone} / {run.chunks}
                      </td>
                      <td className="px-3.5 text-right">{run.itemsSynced.toLocaleString("en-US")}</td>
                      <td className="px-3.5 text-right whitespace-nowrap">
                        {seconds === null ? "—" : seconds < 1 ? "<1 s" : formatDuration(seconds)}
                      </td>
                      <td className="max-w-80 px-3.5 py-2 text-danger-soft">{run.error ?? ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-auto flex items-center gap-3 border-t border-separator px-5 py-2.5 text-xs text-muted">
            <span className="tabular">{total} syncs</span>
            <div className="flex-1" />
            {page > 1 && (
              <Link href={`?page=${page - 1}`} className="hover:text-foreground">
                ← Newer
              </Link>
            )}
            <span className="tabular">
              {page} / {pages}
            </span>
            {page < pages && (
              <Link href={`?page=${page + 1}`} className="hover:text-foreground">
                Older →
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}
