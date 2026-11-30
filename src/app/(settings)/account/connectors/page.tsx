import type { Metadata } from "next";
import { Card, Inner, PageHeader, Tag, type TagTone } from "@/components/ui/primitives";
import { requireUser } from "@/server/auth/session";
import { getGarminConnection } from "@/server/services/garmin-connection";
import { getImportedCounts, getLatestSyncStatus } from "@/server/sync/engine";
import { ConnectForm, DisconnectPanel } from "./connector-forms";
import { SyncPanel } from "./sync-panel";

export const metadata: Metadata = { title: "Connectors" };

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const statusTag: Record<string, { tone: TagTone; label: string }> = {
  active: { tone: "success", label: "Active" },
  expired: { tone: "warning", label: "Key expired" },
  error: { tone: "danger", label: "Error" },
};

export default async function ConnectorsPage() {
  const { user } = await requireUser();
  const [garmin, syncStatus, counts] = await Promise.all([
    getGarminConnection(user.id),
    getLatestSyncStatus(user.id),
    getImportedCounts(user.id),
  ]);
  const tag = garmin ? statusTag[garmin.status] : { tone: "neutral" as const, label: "Not connected" };

  return (
    <>
      <PageHeader trail={["Connectors", "Garmin Connect"]} />
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-6 py-8">
        <Card className="flex flex-col gap-[18px] p-[22px]">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-1 basis-60 flex-col">
              <span className="text-xs text-muted">Personal API key · read only</span>
              <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Garmin Connect</h1>
            </div>
            {tag && <Tag tone={tag.tone}>{tag.label}</Tag>}
          </div>

          {garmin ? (
            <>
              {garmin.status === "expired" && (
                <p className="text-sm text-muted">
                  Garmin no longer accepts the saved key (it expired or was deleted). Paste a new one below.
                </p>
              )}
              <Inner className="tabular flex flex-col gap-2.5 px-[18px] py-4 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-muted">Connected since</span>
                  <span>{dateFormat.format(garmin.createdAt)}</span>
                </div>
                <div className="h-px bg-[#333]" />
                <div className="flex justify-between gap-4">
                  <span className="text-muted">Last sync</span>
                  <span>{garmin.lastSyncAt ? dateTimeFormat.format(garmin.lastSyncAt) : "Not synced yet"}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted">Imported</span>
                  <span>
                    {counts.activities} activities · {counts.days} days of health data
                  </span>
                </div>
              </Inner>
              {garmin.status === "active" && <SyncPanel initial={syncStatus} historyDays={garmin.historyDays} />}
              <ConnectForm mode={garmin.status === "expired" ? "expired" : "replace"} />
              <DisconnectPanel />
            </>
          ) : (
            <>
              <Inner className="flex flex-col gap-2 px-[18px] py-4 text-sm">
                <span className="font-medium">How to get your key</span>
                <ol className="flex list-decimal flex-col gap-1 pl-5 text-muted">
                  <li>
                    Sign in to{" "}
                    <a href="https://connect.garmin.com" className="underline hover:text-foreground">
                      Garmin Connect
                    </a>{" "}
                    on the web and open the Personal API Key page in your settings.
                  </li>
                  <li>Create a key. A 1-year expiry means you won't need to repeat this soon.</li>
                  <li>Copy it right away (Garmin shows it only once) and paste it here.</li>
                </ol>
              </Inner>
              <ConnectForm mode="new" />
              <p className="text-xs text-muted">
                Your key is stored encrypted and only used to read your own Garmin data. You can disconnect at any time.
              </p>
            </>
          )}
        </Card>

        <Card className="flex flex-wrap items-center gap-3 border-dashed p-[22px]">
          <div className="flex flex-1 basis-60 flex-col">
            <span className="text-sm font-medium text-[#d4d4d4]">More sources later</span>
            <span className="text-xs text-muted">intervals.icu, to send planned workouts to your watch</span>
          </div>
          <Tag>Coming soon</Tag>
        </Card>
      </div>
    </>
  );
}
