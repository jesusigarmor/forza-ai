import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";
import { Card, Inner, PageHeader, Tag } from "@/components/ui/primitives";
import { requireUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { user } = await requireUser();
  const firstName = user.name.split(" ")[0];

  return (
    <>
      <PageHeader trail={["Dashboard", "Overview"]} />
      <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-4 px-6 pt-7 pb-14">
        <Card className="flex flex-col gap-[18px] p-[22px]">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex flex-1 basis-60 flex-col">
              <span className="text-xs text-muted">Welcome, {firstName}</span>
              <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Connect a data source</h1>
            </div>
            <Tag tone="neutral">No data yet</Tag>
          </div>
          <Inner className="flex flex-col gap-1 px-[18px] py-4 text-sm text-muted">
            <p>
              Forza reads your activities, sleep, HRV and recovery from Garmin. Once connected, this page shows how
              recovered you are today, your training load and your recent sessions.
            </p>
          </Inner>
          <div>
            <LinkButton href="/account/connectors">Connect Garmin</LinkButton>
          </div>
        </Card>
      </div>
    </>
  );
}
