import type { Metadata } from "next";
import { DailyTablePage } from "../daily-table-page";

export const metadata: Metadata = { title: "Sleep" };

export default function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <DailyTablePage tableKey="sleep" title="Sleep" dayLabel="Night" searchParams={searchParams} />;
}
