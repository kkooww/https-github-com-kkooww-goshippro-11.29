import {
  type ReadReport,
  type ReadStandard,
  type ReportProgress,
  ReportStatus,
  type backendInterface,
} from "@/backend";
import { backendErrorMessage } from "@/lib/backendError";
import { unwrap } from "@/lib/format";
import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { useIsCallerAdmin } from "./useAccess";
import { useBackendQuery, useBackendReady } from "./useBackend";
import { isUploadBusy, useUploadBusy, withRetry } from "./useUpload";

export const READ_STANDARD_KEY = ["readStandard"] as const;
export const READ_REPORT_ROOT = ["readReport"] as const;
export const READ_REPORT_KEY = [...READ_REPORT_ROOT, "full"] as const;
export const READ_REPORT_PROGRESS_KEY = [
  ...READ_REPORT_ROOT,
  "progress",
] as const;

/* ---------- Queries ---------- */

/** The read-only reading-format standard (version, tabs, fields). */
export function useReadStandard() {
  return useBackendQuery<ReadStandard>([...READ_STANDARD_KEY], (a) =>
    a.getReadStandard(),
  );
}

/** Full conformance report of the stored uploads against the standard. */
export function useReadReport() {
  return useBackendQuery<ReadReport>([...READ_REPORT_KEY], (a) =>
    a.getReadReport(),
  );
}

/** Lightweight progress of the report run; polls while a run is in progress. */
export function useReadReportProgress(pollWhileRunning = true) {
  const driver = useReadReportDriverState();
  const queryClient = useQueryClient();
  const cached = queryClient.getQueryData<ReportProgress>([
    ...READ_REPORT_PROGRESS_KEY,
  ]);
  // The local driver writes progress into the cache itself; poll only for runs driven elsewhere.
  const poll =
    pollWhileRunning &&
    driver.phase !== "running" &&
    cached?.status === ReportStatus.running;
  return useBackendQuery<ReportProgress>(
    [...READ_REPORT_PROGRESS_KEY],
    (a) => a.getReadReportProgress(),
    { refetchInterval: poll ? 5_000 : false },
  );
}

/* ---------- Report driver (one per browser, shared by every caller) ---------- */

export type ReadReportPhase =
  | "idle"
  | "running"
  | "waiting"
  | "paused"
  | "done"
  | "elsewhere";

export interface ReadReportDriverState {
  phase: ReadReportPhase;
  steps: number;
  rowsScanned: bigint;
  rowsTotal: bigint;
  error?: string;
}

const MAX_STEPS = 20_000;
const LOCK_NAME = "goshippro-read-report-driver";

let state: ReadReportDriverState = {
  phase: "idle",
  steps: 0,
  rowsScanned: 0n,
  rowsTotal: 0n,
};
let currentRun: Promise<void> | null = null;
let restartRequested = false;
const listeners = new Set<() => void>();

function setState(next: ReadReportDriverState) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useReadReportDriverState(): ReadReportDriverState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function driveLoop(
  actor: backendInterface,
  queryClient: QueryClient,
  restart: boolean,
) {
  let steps = 0;
  let rowsScanned = 0n;
  let rowsTotal = 0n;
  let nextRestart = restart;
  setState({ phase: "running", steps, rowsScanned, rowsTotal });
  try {
    while (steps < MAX_STEPS) {
      if (restartRequested) {
        restartRequested = false;
        nextRestart = true;
      }
      // Uploads have priority; the report waits until the upload queue is idle.
      if (isUploadBusy()) {
        setState({ phase: "waiting", steps, rowsScanned, rowsTotal });
        await sleep(2_000);
        continue;
      }
      const flag = nextRestart;
      const result = unwrap(
        await withRetry(() => actor.runReadReportStep(flag)),
      );
      nextRestart = false;
      steps += 1;
      rowsScanned = result.progress.rowsScanned;
      rowsTotal = result.progress.rowsTotal;
      queryClient.setQueryData([...READ_REPORT_PROGRESS_KEY], result.progress);
      if (
        (result.done || result.progress.status === ReportStatus.done) &&
        !restartRequested
      ) {
        setState({ phase: "done", steps, rowsScanned, rowsTotal });
        void queryClient.invalidateQueries({ queryKey: [...READ_REPORT_ROOT] });
        return;
      }
      setState({ phase: "running", steps, rowsScanned, rowsTotal });
    }
    setState({
      phase: "paused",
      steps,
      rowsScanned,
      rowsTotal,
      error: "本次读取报告步数已达上限,点击继续即可接着检查",
    });
  } catch (error) {
    setState({
      phase: "paused",
      steps,
      rowsScanned,
      rowsTotal,
      error: backendErrorMessage(error),
    });
    void queryClient.invalidateQueries({ queryKey: [...READ_REPORT_ROOT] });
  }
}

/** Starts the report driver or joins the running one; a Web Lock keeps it to one tab. */
export function startReadReportDriver(
  actor: backendInterface,
  queryClient: QueryClient,
  restart = false,
): Promise<void> {
  if (currentRun) {
    if (restart) restartRequested = true;
    return currentRun;
  }
  const run = async () => {
    const locks =
      typeof navigator !== "undefined" ? navigator.locks : undefined;
    if (!locks) {
      await driveLoop(actor, queryClient, restart);
      return;
    }
    await locks.request(LOCK_NAME, { ifAvailable: true }, async (lock) => {
      if (!lock) {
        setState({ ...state, phase: "elsewhere" });
        return;
      }
      await driveLoop(actor, queryClient, restart);
    });
  };
  currentRun = run().finally(() => {
    currentRun = null;
  });
  return currentRun;
}

export interface RunReadReport {
  state: ReadReportDriverState;
  isAdmin: boolean;
  /** Runs (or resumes) the report; `restart` rescans every stored upload. Admin only. */
  run: (restart?: boolean) => Promise<void>;
}

/**
 * Admin-only driver that loops runReadReportStep until done, waiting while uploads run.
 * With `auto`, starts by itself when the report is stale, unfinished or not started.
 */
export function useRunReadReport(auto = false): RunReadReport {
  const { actor, ready } = useBackendReady();
  const queryClient = useQueryClient();
  const admin = useIsCallerAdmin();
  const isAdmin = admin.data === true;
  const driver = useReadReportDriverState();
  const uploadBusy = useUploadBusy();
  const progress = useBackendQuery<ReportProgress>(
    [...READ_REPORT_PROGRESS_KEY],
    (a) => a.getReadReportProgress(),
    { enabled: auto },
  );
  const lastAutoKey = useRef<string | null>(null);
  const wasBusy = useRef(uploadBusy);

  // New uploads make the report stale: re-read progress once the upload queue goes idle.
  useEffect(() => {
    if (wasBusy.current && !uploadBusy) {
      void queryClient.invalidateQueries({ queryKey: [...READ_REPORT_ROOT] });
    }
    wasBusy.current = uploadBusy;
  }, [uploadBusy, queryClient]);

  const data = progress.data;
  const phase = driver.phase;
  useEffect(() => {
    if (!auto || !isAdmin || !ready || !actor || !data || uploadBusy) return;
    if (phase === "running" || phase === "waiting" || phase === "paused")
      return;
    const needsRun =
      data.stale ||
      data.status === ReportStatus.notStarted ||
      data.status === ReportStatus.running;
    if (!needsRun) return;
    const key = `${data.runId}-${data.status}-${data.stale}-${data.rowsTotal}`;
    if (lastAutoKey.current === key) return;
    lastAutoKey.current = key;
    void startReadReportDriver(actor, queryClient, data.stale);
  }, [auto, isAdmin, ready, actor, data, uploadBusy, phase, queryClient]);

  const run = useCallback(
    async (restart = false) => {
      if (!actor || !isAdmin) return;
      await startReadReportDriver(actor, queryClient, restart);
    },
    [actor, isAdmin, queryClient],
  );

  return { state: driver, isAdmin, run };
}
