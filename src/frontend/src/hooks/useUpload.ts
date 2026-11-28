import {
  type ChunkInput,
  type ChunkResult,
  type CoverageReport,
  type DataDictionaryEntry,
  type SummaryResult,
  type SummaryStatus,
  type TabStat,
  type UploadMode,
  type UploadProgress,
  type UploadSession,
  UploadStatus,
} from "@/backend";
import { unwrap } from "@/lib/format";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import {
  QK,
  useBackendMutation,
  useBackendQuery,
  useBackendReady,
} from "./useBackend";

const TABS_KEY = [...QK.upload, "tabs"];
const SESSIONS_KEY = [...QK.upload, "sessions"];
const OPEN_KEY = [...QK.upload, "open"];
const SUMMARY_KEY = [...QK.upload, "summaryStatus"];

/* ---- busy flag: while files are uploading the heavy statistics queries stay idle ---- */

let busyCount = 0;
const busyListeners = new Set<() => void>();

export function setUploadBusy(on: boolean) {
  busyCount = Math.max(0, busyCount + (on ? 1 : -1));
  for (const listener of busyListeners) listener();
}

function subscribeBusy(listener: () => void) {
  busyListeners.add(listener);
  return () => {
    busyListeners.delete(listener);
  };
}

/** Non-hook read of the busy flag, for long-running loops outside React. */
export function isUploadBusy(): boolean {
  return busyCount > 0;
}

export function useUploadBusy(): boolean {
  return useSyncExternalStore(
    subscribeBusy,
    () => busyCount > 0,
    () => false,
  );
}

/* ---- retry with exponential backoff ---- */

const PERMANENT_ERROR = /输入无效|没有执行该操作的权限|未找到对应记录/;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Runs `fn`, retrying transient failures with 1 s, 2 s, 4 s ... delays. Permanent API errors are not retried. */
export async function withRetry<T>(
  fn: () => Promise<T>,
  retries = 3,
  baseMs = 1_000,
): Promise<T> {
  let attempt = 0;
  for (;;) {
    try {
      return await fn();
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (attempt >= retries || PERMANENT_ERROR.test(message)) throw error;
      await sleep(baseMs * 2 ** attempt);
      attempt++;
    }
  }
}

/* ---- queries ---- */

export function useUploadedTabs() {
  return useBackendQuery<TabStat[]>(TABS_KEY, (a) => a.listUploadedTabs());
}

export function useUploadSessions() {
  return useBackendQuery<UploadSession[]>(SESSIONS_KEY, (a) =>
    a.listUploadSessions(),
  );
}

export function useOpenUploads() {
  return useBackendQuery<UploadProgress[]>(OPEN_KEY, (a) =>
    a.listOpenUploads(),
  );
}

export function useSummaryStatus() {
  return useBackendQuery<SummaryStatus>(SUMMARY_KEY, (a) =>
    a.getSummaryStatus(),
  );
}

/** Tabs whose data the backend has fully confirmed: stored tab plus a finished upload session. */
export function confirmedTabNames(
  tabs: readonly TabStat[] | undefined,
  sessions: readonly UploadSession[] | undefined,
): Set<string> {
  const names = new Set<string>();
  if (!tabs || !sessions) return names;
  const finished = new Set(
    sessions
      .filter((s) => s.status === UploadStatus.finished)
      .map((s) => s.tab),
  );
  for (const tab of tabs) {
    if (finished.has(tab.tab)) names.add(tab.tab);
  }
  return names;
}

/** Heavy statistics: not fetched while an upload or summary run is in progress. */
export function useDataDictionary() {
  const busy = useUploadBusy();
  return useBackendQuery<DataDictionaryEntry[]>(
    [...QK.upload, "dictionary"],
    (a) => a.getDataDictionary(),
    { enabled: !busy },
  );
}

export function useCoverageReport() {
  const busy = useUploadBusy();
  return useBackendQuery<CoverageReport>(
    [...QK.upload, "coverage"],
    (a) => a.getCoverageReport(),
    { enabled: !busy },
  );
}

/* ---- mutations: none of them invalidate heavy queries ---- */

export function useBeginUpload() {
  return useBackendMutation<
    { tab: string; fileName: string; mode: UploadMode },
    bigint
  >(async (a, v) => unwrap(await a.beginUpload(v.tab, v.fileName, v.mode)));
}

export function useAppendChunk() {
  return useBackendMutation<
    { sessionId: bigint; chunk: ChunkInput },
    ChunkResult
  >(async (a, v) => unwrap(await a.appendChunk(v.sessionId, v.chunk)));
}

export function useFinishUpload() {
  return useBackendMutation<bigint, UploadSession>(async (a, sessionId) =>
    unwrap(await a.finishUpload(sessionId)),
  );
}

export function useGetUploadProgress() {
  return useBackendMutation<bigint, UploadProgress | null>((a, sessionId) =>
    a.getUploadProgress(sessionId),
  );
}

export function useRunCrossFileSummary() {
  return useBackendMutation<void, SummaryResult>(async (a) =>
    unwrap(await a.runCrossFileSummary()),
  );
}

const COMPACT_MAX_ROUNDS = 300;

/**
 * Returns a stable `compactAll()` that calls compactLegacyStorage until done,
 * two consecutive rounds remove nothing, or 300 rounds. Resolves to the total
 * removed count and never throws.
 */
export function useCompactStorage() {
  const { actor } = useBackendReady();
  return useCallback(async (): Promise<number> => {
    let total = 0;
    if (!actor) return total;
    let idleRounds = 0;
    try {
      for (let round = 0; round < COMPACT_MAX_ROUNDS; round++) {
        const result = unwrap(
          await withRetry(() => actor.compactLegacyStorage()),
        );
        const removed = Number(result.removed);
        total += removed;
        if (result.done) break;
        idleRounds = removed === 0 ? idleRounds + 1 : 0;
        if (idleRounds >= 2) break;
      }
    } catch {
      // swallow: resolve with what was removed so far
    }
    return total;
  }, [actor]);
}

/** Refreshes only the light upload lists (tabs, sessions, open sessions). */
export function useRefreshUploadLists() {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await Promise.all(
      [TABS_KEY, SESSIONS_KEY, OPEN_KEY].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
  }, [queryClient]);
}

/** One refresh of everything the upload page and overview show; called once after the whole queue finishes. */
export function useRefreshAfterUpload() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: QK.upload });
    void queryClient.invalidateQueries({ queryKey: QK.overview });
  }, [queryClient]);
}
