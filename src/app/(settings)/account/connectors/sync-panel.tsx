"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/primitives";
import { setHistoryDepthAction, syncNowAction } from "./actions";

export type SyncStatusView = {
  status: "running" | "done" | "failed";
  kind: "backfill" | "delta";
  done: number;
  total: number;
  current: string | null;
  itemsSynced: number;
  error: string | null;
};

const POLL_MS = 1500;

export function SyncPanel({ initial, historyDays }: { initial: SyncStatusView | null; historyDays: number }) {
  const [status, setStatus] = useState(initial);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const running = status?.status === "running";

  // Poll while a sync runs; refresh the page (last sync, sidebar) when it ends.
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(async () => {
      const res = await fetch("/api/sync/status", { cache: "no-store" });
      if (!res.ok) return;
      const next = (await res.json()) as SyncStatusView | null;
      setStatus(next);
      if (next?.status !== "running") router.refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [running, router]);

  useEffect(() => setStatus(initial), [initial]);

  const percent = status?.total ? Math.round((status.done / status.total) * 100) : 0;

  return (
    <div className="flex flex-col gap-4">
      {running && status && (
        <div className="flex flex-col gap-2">
          <div className="tabular flex justify-between gap-4 text-[13px]">
            <span>
              {status.kind === "backfill" ? "Importing your history" : "Syncing"}
              {status.current ? ` · ${status.current}` : ""}
            </span>
            <span className="text-muted">
              {status.done} of {status.total}
            </span>
          </div>
          <div
            className="h-1.5 rounded-full bg-border"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-1.5 rounded-full bg-foreground transition-[width]" style={{ width: `${percent}%` }} />
          </div>
          <span className="text-xs text-muted">
            You can keep using Forza while this runs. {status.itemsSynced} items imported so far.
          </span>
        </div>
      )}
      {status?.status === "failed" && status.error && (
        <p role="alert" className="text-[13px] text-danger-soft">
          Last sync failed: {status.error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={running || pending}
          onClick={() =>
            startTransition(async () => {
              await syncNowAction();
              router.refresh();
            })
          }
        >
          {running ? "Syncing…" : pending ? "Starting…" : "Sync now"}
        </Button>
        <form
          action={(formData) =>
            startTransition(async () => {
              await setHistoryDepthAction(formData);
              router.refresh();
            })
          }
        >
          <Select
            id="history-days"
            name="historyDays"
            prefix="History"
            aria-label="History to import"
            defaultValue={String(historyDays)}
            disabled={running || pending}
            onChange={(e) => e.currentTarget.form?.requestSubmit()}
          >
            <option value="365">Last year</option>
            <option value="730">Last 2 years</option>
            <option value="1825">Last 5 years</option>
          </Select>
        </form>
      </div>
    </div>
  );
}
