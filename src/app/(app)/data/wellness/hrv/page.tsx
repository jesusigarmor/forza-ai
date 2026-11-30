import type { Metadata } from "next";
import { DailyTablePage } from "../daily-table-page";

export const metadata: Metadata = { title: "HRV & VO2 max" };

export default function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <DailyTablePage tableKey="hrv" title="HRV & VO2 max" dayLabel="Day" searchParams={searchParams} />;
}
