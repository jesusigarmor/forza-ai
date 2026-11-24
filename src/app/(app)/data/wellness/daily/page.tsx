import type { Metadata } from "next";
import { DailyTablePage } from "../daily-table-page";

export const metadata: Metadata = { title: "Daily summary" };

export default function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <DailyTablePage tableKey="daily" title="Daily summary" dayLabel="Day" searchParams={searchParams} />;
}
