import type { Metadata } from "next";
import { Card, Inner, PageHeader, Tag } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Connectors" };

export default function ConnectorsPage() {
  return (
    <>
      <PageHeader trail={["Connectors", "Garmin Connect"]} />
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-6 py-8">
        <Card className="flex flex-col gap-4 p-[22px]">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-1 basis-60 flex-col">
              <span className="text-xs text-muted">Personal API key · read only</span>
              <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Garmin Connect</h1>
            </div>
            <Tag tone="neutral">Not connected</Tag>
          </div>
          <Inner className="px-[18px] py-4 text-sm text-muted">
            Connecting Garmin with your personal API key arrives in the next build step (Connectors + Sync).
          </Inner>
        </Card>
      </div>
    </>
  );
}
