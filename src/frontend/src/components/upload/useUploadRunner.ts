import {
  type UploadProgress as BackendProgress,
  type ChunkConfirmation,
  type TabStat,
  type UploadMode,
  UploadStatus,
} from "@/backend";
import { usePipelineKick } from "@/hooks/usePipeline";
import {
  confirmedTabNames,
  setUploadBusy,
  useAppendChunk,
  useBeginUpload,
  useCompactStorage,
  useFinishUpload,
  useGetUploadProgress,
  useOpenUploads,
  useRefreshAfterUpload,
  useRefreshUploadLists,
  useUploadSessions,
  useUploadedTabs,
  withRetry,
} from "@/hooks/useUpload";
import {
  type DataRow,
  type RowChunk,
  chunkRows,
  coveredRowSet,
  findTimeColumn,
  splitByCutoff,
} from "@/lib/csv";
import { errorText } from "@/lib/format";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  type FileAnalysis,
  type RecognizedFile,
  analyzeFile,
} from "./analysis";
import { OVERLAP_HOURS } from "./tab-signatures";
import { useCrossFileSummary } from "./useCrossFileSummary";

export interface UploadItem {
  id: string;
  fileName: string;
  size: number;
  /** Undefined while the file is still being parsed. */
  analysis?: FileAnalysis;
  file: File;
}

export type UploadPhase = "idle" | "running" | "finishing" | "error" | "done";
export type FailedStage = "prepare" | "batch" | "finish";

export interface UploadProgress {
  phase: UploadPhase;
  chunksTotal: number;
  chunksDone: number;
  rowsPlanned: number;
  rowsSkipped: number;
  received: number;
  added: number;
  duplicates: number;
  messagesAdded: number;
  messagesEdited: number;
  messagesRevoked: number;
  missingKeyEvidence: number;
  /** True when the run continued a session that the backend had already partly confirmed. */
  resumed: boolean;
  failedStage?: FailedStage;
  error?: string;
}

export interface UploadPlan {
  rows: DataRow[];
  chunks: RowChunk[];
  rowsPlanned: number;
  rowsSkipped: number;
  mode: UploadMode;
}

/** What the backend already holds for a queued file. */
export type ExistingState =
  | { kind: "complete" }
  | {
      kind: "partial";
      rowsConfirmed: number;
      chunksConfirmed: number;
      nextRowIndex: number;
    };

interface Runtime extends UploadProgress {
  plan: UploadPlan;
  sessionId?: bigint;
}

const HOUR_MS = 3_600_000;

/** Rows to send for one recognised file; in re-upload mode only rows inside the 48-hour overlap window and newer. */
export function buildPlan(
  file: RecognizedFile,
  reupload: boolean,
  tabs: readonly TabStat[] | undefined,
): UploadPlan {
  let rows = file.dataRows;
  let rowsSkipped = 0;
  if (reupload) {
    const stat = tabs?.find((t) => t.tab === file.signature.tab);
    const timeColumn = findTimeColumn(file.columns);
    if (stat?.timeEnd !== undefined && timeColumn !== null) {
      const cutoff =
        Number(stat.timeEnd / 1_000_000n) - OVERLAP_HOURS * HOUR_MS;
      const split = splitByCutoff(rows, timeColumn, cutoff);
      rows = split.kept;
      rowsSkipped = split.skipped;
    }
  }
  const mode: UploadMode = reupload
    ? {
        __kind__: "incremental",
        incremental: { overlapHours: BigInt(OVERLAP_HOURS) },
      }
    : { __kind__: "full", full: null };
  return {
    rows,
    chunks: chunkRows(rows),
    rowsPlanned: rows.length,
    rowsSkipped,
    mode,
  };
}

function emptyProgress(plan: UploadPlan): UploadProgress {
  return {
    phase: "idle",
    chunksTotal: plan.chunks.length,
    chunksDone: 0,
    rowsPlanned: plan.rowsPlanned,
    rowsSkipped: plan.rowsSkipped,
    received: 0,
    added: 0,
    duplicates: 0,
    messagesAdded: 0,
    messagesEdited: 0,
    messagesRevoked: 0,
    missingKeyEvidence: 0,
    resumed: false,
  };
}

function toProgress(runtime: Runtime): UploadProgress {
  const { plan: _plan, sessionId: _sessionId, ...progress } = runtime;
  return progress;
}

/** Chinese explanation of a backend or network failure, keeping the original text for diagnosis. */
function describeFailure(error: unknown): string {
  const raw = errorText(error);
  const short = raw.length > 200 ? `${raw.slice(0, 200)}…` : raw;
  let reason = "";
  if (/IC0532|out of memory|heap|memory/i.test(raw)) {
    reason = "后端内存不足";
  } else if (/timeout|timed out|超时/i.test(raw)) {
    reason = "请求超时";
  } else if (/failed to fetch|network|NetworkError|网络/i.test(raw)) {
    reason = "网络连接中断";
  } else if (/IC0508|IC0509|stopped|stopping/i.test(raw)) {
    reason = "后端正在升级或暂时停止";
  } else if (/payload|too large|size|IC0504|IC0503/i.test(raw)) {
    reason = "请求体过大";
  } else if (/trap|reject|IC05/i.test(raw)) {
    reason = "后端拒绝了请求";
  }
  return reason ? `${reason}(${short})` : short;
}

const STORAGE_FULL = /IC0532|insufficient cycles|cannot grow memory/i;

/** finishUpload still failed for lack of memory or cycles after one cleanup and retry. */
class StorageFullError extends Error {
  readonly cause: unknown;
  constructor(cause: unknown) {
    super(errorText(cause));
    this.cause = cause;
  }
}

function matchOpenSession(
  open: readonly BackendProgress[],
  tab: string,
  fileName: string,
): BackendProgress | undefined {
  let best: BackendProgress | undefined;
  for (const session of open) {
    if (session.tab !== tab || session.fileName !== fileName) continue;
    if (!best || session.rowsConfirmed > best.rowsConfirmed) best = session;
  }
  return best;
}

export function useUploadQueue() {
  const { mutateAsync: beginUpload } = useBeginUpload();
  const { mutateAsync: appendChunk } = useAppendChunk();
  const { mutateAsync: finishUpload } = useFinishUpload();
  const { mutateAsync: getProgress } = useGetUploadProgress();
  const compactAll = useCompactStorage();
  const tabsQuery = useUploadedTabs();
  const sessionsQuery = useUploadSessions();
  const openQuery = useOpenUploads();
  const refreshLists = useRefreshUploadLists();
  const refreshAll = useRefreshAfterUpload();
  const { summary, runSummary, runSummaryAndRefresh } = useCrossFileSummary();
  const kickPipeline = usePipelineKick();
  const tabs = tabsQuery.data;
  const { refetch: refetchTabs } = tabsQuery;
  const { refetch: refetchSessions } = sessionsQuery;
  const { refetch: refetchOpen } = openQuery;

  const [items, setItems] = useState<UploadItem[]>([]);
  const [progress, setProgress] = useState<Record<string, UploadProgress>>({});
  const [reupload, setReupload] = useState(false);
  const [running, setRunning] = useState(false);
  const runtimes = useRef(new Map<string, Runtime>());
  const busy = useRef(false);
  const knownIds = useRef(new Set<string>());
  const openRef = useRef<BackendProgress[]>([]);

  const completedTabs = useMemo(
    () => confirmedTabNames(tabs, sessionsQuery.data),
    [tabs, sessionsQuery.data],
  );

  const addFiles = useCallback(async (files: File[]) => {
    const added: UploadItem[] = [];
    for (const file of files) {
      const id = `${file.name}:${file.size}:${file.lastModified}`;
      if (knownIds.current.has(id)) continue;
      knownIds.current.add(id);
      added.push({ id, fileName: file.name, size: file.size, file });
    }
    if (added.length === 0) return;
    setItems((prev) => [...prev, ...added]);
    for (const item of added) {
      const analysis = await analyzeFile(item.file);
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, analysis } : it)),
      );
    }
  }, []);

  const removeItem = useCallback((id: string) => {
    runtimes.current.delete(id);
    knownIds.current.delete(id);
    setItems((prev) => prev.filter((item) => item.id !== id));
    setProgress((prev) => {
      const { [id]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const clear = useCallback(() => {
    runtimes.current.clear();
    knownIds.current.clear();
    setItems([]);
    setProgress({});
  }, []);

  /** Tabs already claimed by an earlier file in the queue; later files for the same tab are not sent. */
  const duplicateIds = useMemo(() => {
    const seen = new Set<string>();
    const duplicates = new Set<string>();
    for (const item of items) {
      if (item.analysis?.kind !== "recognized") continue;
      const tab = item.analysis.signature.tab;
      if (seen.has(tab)) duplicates.add(item.id);
      else seen.add(tab);
    }
    return duplicates;
  }, [items]);

  const previews = useMemo(() => {
    const map = new Map<string, UploadPlan>();
    for (const item of items) {
      if (item.analysis?.kind === "recognized") {
        map.set(item.id, buildPlan(item.analysis, reupload, tabs));
      }
    }
    return map;
  }, [items, reupload, tabs]);

  /** Backend-confirmed state of each queued file: already complete, or partly uploaded and resumable. */
  const existing = useMemo(() => {
    const map = new Map<string, ExistingState>();
    for (const item of items) {
      if (item.analysis?.kind !== "recognized") continue;
      const tab = item.analysis.signature.tab;
      if (completedTabs.has(tab)) {
        map.set(item.id, { kind: "complete" });
        continue;
      }
      const open = matchOpenSession(openQuery.data ?? [], tab, item.fileName);
      if (open) {
        map.set(item.id, {
          kind: "partial",
          rowsConfirmed: Number(open.rowsConfirmed),
          chunksConfirmed: Number(open.chunksConfirmed),
          nextRowIndex: Number(open.nextRowIndex),
        });
      }
    }
    return map;
  }, [items, completedTabs, openQuery.data]);

  const publish = useCallback((id: string, runtime: Runtime) => {
    setProgress((prev) => ({ ...prev, [id]: toProgress(runtime) }));
  }, []);

  /** Sends one file; every backend call is retried with backoff and resumes from batches the backend confirmed. */
  const runItem = useCallback(
    async (item: UploadItem, plan: UploadPlan): Promise<boolean> => {
      const analysis = item.analysis;
      if (analysis?.kind !== "recognized") return false;
      const existingRuntime = runtimes.current.get(item.id);
      const runtime: Runtime = existingRuntime ?? {
        ...emptyProgress(plan),
        plan,
      };
      if (!existingRuntime) runtimes.current.set(item.id, runtime);
      runtime.phase = "running";
      runtime.error = undefined;
      runtime.failedStage = undefined;
      publish(item.id, runtime);
      const tab = analysis.signature.tab;
      let stage: FailedStage = "prepare";
      try {
        if (runtime.plan.rows.length > 0) {
          let sessionId = runtime.sessionId;
          let confirmed: readonly ChunkConfirmation[] = [];
          let alreadyFinished = false;
          if (sessionId !== undefined) {
            const known = sessionId;
            const state = await withRetry(() => getProgress(known));
            if (state === null) sessionId = undefined;
            else if (state.status === UploadStatus.finished) {
              alreadyFinished = true;
            } else confirmed = state.chunks;
          } else {
            const open = matchOpenSession(openRef.current, tab, item.fileName);
            if (open) {
              sessionId = open.sessionId;
              confirmed = open.chunks;
              runtime.resumed = true;
            }
          }
          if (!alreadyFinished) {
            if (sessionId === undefined) {
              sessionId = await withRetry(() =>
                beginUpload({
                  tab,
                  fileName: item.fileName,
                  mode: runtime.plan.mode,
                }),
              );
              confirmed = [];
            }
            runtime.sessionId = sessionId;
            const covered = coveredRowSet(confirmed);
            const remaining =
              covered.size === 0
                ? runtime.plan.rows
                : runtime.plan.rows.filter((r) => !covered.has(r.fileRow));
            const chunks =
              covered.size === 0 ? runtime.plan.chunks : chunkRows(remaining);
            runtime.chunksTotal = confirmed.length + chunks.length;
            runtime.chunksDone = confirmed.length;
            publish(item.id, runtime);
            stage = "batch";
            const activeSession = sessionId;
            for (const chunk of chunks) {
              const result = await withRetry(() =>
                appendChunk({
                  sessionId: activeSession,
                  chunk: {
                    tab,
                    rows: chunk.rows,
                    firstRowIndex: BigInt(chunk.firstRow),
                    headerRowIndex: BigInt(analysis.headerRow),
                    columns: analysis.columns,
                  },
                }),
              );
              runtime.chunksDone += 1;
              if (!result.alreadyApplied) {
                runtime.received += Number(result.received);
                runtime.added += Number(result.added);
                runtime.duplicates += Number(result.duplicates);
                runtime.messagesAdded += Number(result.messagesAdded);
                runtime.messagesEdited += Number(result.messagesEdited);
                runtime.messagesRevoked += Number(result.messagesRevoked);
                runtime.missingKeyEvidence += Number(result.missingKeyEvidence);
              }
              publish(item.id, runtime);
            }
            stage = "finish";
            runtime.phase = "finishing";
            publish(item.id, runtime);
            try {
              await withRetry(() => finishUpload(activeSession));
            } catch (finishError) {
              if (!STORAGE_FULL.test(errorText(finishError))) throw finishError;
              // Rows are already stored: free legacy storage, then retry the final status flip once.
              await compactAll();
              try {
                await withRetry(() => finishUpload(activeSession));
              } catch (retryError) {
                if (STORAGE_FULL.test(errorText(retryError))) {
                  throw new StorageFullError(retryError);
                }
                throw retryError;
              }
            }
          }
        }
        runtime.phase = "done";
        publish(item.id, runtime);
        await refreshLists();
        return true;
      } catch (error) {
        runtime.phase = "error";
        runtime.failedStage = stage;
        const where =
          stage === "finish"
            ? "收尾失败"
            : stage === "batch"
              ? `第 ${runtime.chunksDone + 1} 批发送失败`
              : "准备上传失败";
        runtime.error =
          error instanceof StorageFullError
            ? `所有行都已保存,只有收尾这一步因存储内存或 cycles 不足而失败;可能需要为项目存储充值 cycles,充值后再点击重试即可从收尾继续,不会重复写入(${describeFailure(error.cause)})`
            : `${where}(已自动重试):${describeFailure(error)}`;
        publish(item.id, runtime);
        return false;
      }
    },
    [
      appendChunk,
      beginUpload,
      compactAll,
      finishUpload,
      getProgress,
      publish,
      refreshLists,
    ],
  );

  /** Sends every confirmed file one after another; failed files stay resumable and the rest continue. */
  const start = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setRunning(true);
    setUploadBusy(true);
    let finishedAny = false;
    try {
      const [tabsRes, sessionsRes, openRes] = await Promise.all([
        refetchTabs(),
        refetchSessions(),
        refetchOpen(),
      ]);
      openRef.current = openRes.data ?? [];
      const completedNow = confirmedTabNames(tabsRes.data, sessionsRes.data);
      for (const item of items) {
        if (item.analysis?.kind !== "recognized" || duplicateIds.has(item.id)) {
          continue;
        }
        const runtime = runtimes.current.get(item.id);
        if (runtime?.phase === "done") continue;
        if (
          !runtime &&
          !reupload &&
          completedNow.has(item.analysis.signature.tab)
        ) {
          continue;
        }
        const plan = runtime?.plan ?? previews.get(item.id);
        if (plan && (await runItem(item, plan))) finishedAny = true;
      }
      if (finishedAny) {
        await runSummary();
        // Generate cases, rules, templates, reply options, group mappings and the pack automatically;
        // the shared driver waits until this queue is idle and never runs twice.
        void kickPipeline("continue");
      }
    } finally {
      busy.current = false;
      setRunning(false);
      setUploadBusy(false);
      refreshAll();
      // Housekeeping after the queue ends; not awaited so the queue is idle immediately.
      void compactAll().catch(() => undefined);
    }
  }, [
    compactAll,
    duplicateIds,
    items,
    kickPipeline,
    previews,
    refetchOpen,
    refetchSessions,
    refetchTabs,
    refreshAll,
    reupload,
    runItem,
    runSummary,
  ]);

  /** Forget a finished file's run so it can be sent again; the backend de-duplicates identical rows. */
  const resetItem = useCallback((id: string) => {
    runtimes.current.delete(id);
    setProgress((prev) => {
      const { [id]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const sendable = items.filter(
    (item) =>
      item.analysis?.kind === "recognized" &&
      !duplicateIds.has(item.id) &&
      progress[item.id]?.phase !== "done" &&
      !(
        existing.get(item.id)?.kind === "complete" &&
        !reupload &&
        !progress[item.id]
      ),
  ).length;

  return {
    items,
    progress,
    previews,
    existing,
    duplicateIds,
    reupload,
    setReupload,
    running,
    sendable,
    summary,
    addFiles,
    removeItem,
    resetItem,
    clear,
    start,
    runSummary: runSummaryAndRefresh,
  };
}
