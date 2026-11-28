import {
  type BatchApproveResult,
  type GroupMappingView,
  PipelineStage,
  type PipelineStatus,
  type PipelineStepResult,
  type ReplyDecision,
  type ReplyOption,
  type ReplyOptionStatus,
  type backendInterface,
} from "@/backend";
import { errorText, unwrap } from "@/lib/format";
import type { PageOf } from "@/lib/types";
import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import {
  PIPELINE_OUTPUT_KEYS,
  QK,
  fetchAllPages,
  useBackendMutation,
  useBackendQuery,
  useBackendReady,
} from "./useBackend";
import { isUploadBusy, useUploadBusy, withRetry } from "./useUpload";

export const PIPELINE_STATUS_KEY = [...QK.pipeline, "status"];

export const PIPELINE_STAGE_LABEL: Record<PipelineStage, string> = {
  [PipelineStage.eventSplit]: "拆分事件",
  [PipelineStage.cases]: "生成案例",
  [PipelineStage.rulesTemplates]: "提炼规则与模板",
  [PipelineStage.replyOptions]: "生成回复选项",
  [PipelineStage.groupMapping]: "匹配群名与客户",
  [PipelineStage.packRefresh]: "刷新插件知识包",
  [PipelineStage.done]: "已完成",
};

/* ---------- Pipeline queries and mutations ---------- */

export function usePipelineStatus() {
  return useBackendQuery<PipelineStatus>(PIPELINE_STATUS_KEY, (a) =>
    a.getPipelineStatus(),
  );
}

export function useRunPipelineStep() {
  return useBackendMutation<void, PipelineStepResult>(
    async (a) => unwrap(await a.runPipelineStep()),
    [QK.pipeline],
  );
}

export function useRetryPipeline() {
  return useBackendMutation<void, PipelineStatus>(
    async (a) => unwrap(await a.retryPipeline()),
    [QK.pipeline],
  );
}

export function useRestartPipeline() {
  return useBackendMutation<void, PipelineStatus>(
    async (a) => unwrap(await a.restartPipeline()),
    [QK.pipeline],
  );
}

/* ---------- Automatic driver (one per browser, shared by every caller) ---------- */

export type DriverPhase = "idle" | "running" | "paused" | "done" | "elsewhere";
export type DriverMode = "continue" | "retry" | "restart";

export interface DriverState {
  phase: DriverPhase;
  steps: number;
  stage?: PipelineStage;
  error?: string;
}

const MAX_STEPS = 20_000;
const LOCK_NAME = "goshippro-pipeline-driver";

let driverState: DriverState = { phase: "idle", steps: 0 };
let currentRun: Promise<void> | null = null;
let restartRequested = false;
const driverListeners = new Set<() => void>();

function setDriver(next: DriverState) {
  driverState = next;
  for (const listener of driverListeners) listener();
}

function subscribeDriver(listener: () => void) {
  driverListeners.add(listener);
  return () => {
    driverListeners.delete(listener);
  };
}

export function usePipelineDriverState(): DriverState {
  return useSyncExternalStore(
    subscribeDriver,
    () => driverState,
    () => driverState,
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function refreshOutputs(queryClient: QueryClient) {
  for (const key of PIPELINE_OUTPUT_KEYS) {
    void queryClient.invalidateQueries({ queryKey: key });
  }
}

async function driveLoop(
  actor: backendInterface,
  queryClient: QueryClient,
  mode: DriverMode,
) {
  let steps = 0;
  let stage: PipelineStage | undefined;
  setDriver({ phase: "running", steps });
  try {
    if (mode === "restart") restartRequested = true;
    if (mode === "retry") {
      queryClient.setQueryData(
        PIPELINE_STATUS_KEY,
        unwrap(await withRetry(() => actor.retryPipeline())),
      );
    }
    while (steps < MAX_STEPS) {
      if (restartRequested) {
        restartRequested = false;
        queryClient.setQueryData(
          PIPELINE_STATUS_KEY,
          unwrap(await withRetry(() => actor.restartPipeline())),
        );
      }
      // Uploads have priority; wait until the queue and its summary are finished.
      if (isUploadBusy()) {
        await sleep(2_000);
        continue;
      }
      const result = unwrap(await withRetry(() => actor.runPipelineStep()));
      steps += 1;
      queryClient.setQueryData(PIPELINE_STATUS_KEY, result.status);
      if (stage !== undefined && stage !== result.status.stage) {
        refreshOutputs(queryClient);
      }
      stage = result.status.stage;
      if ((result.done || result.status.done) && !restartRequested) {
        setDriver({ phase: "done", steps, stage: PipelineStage.done });
        refreshOutputs(queryClient);
        return;
      }
      const failed = result.status.failedBatch;
      if (failed && result.batchProcessed === 0n) {
        setDriver({ phase: "paused", steps, stage, error: failed.reasonZh });
        refreshOutputs(queryClient);
        return;
      }
      setDriver({ phase: "running", steps, stage });
    }
    setDriver({
      phase: "paused",
      steps,
      stage,
      error: "本次处理步数已达上限,刷新页面或点击继续即可接着处理",
    });
  } catch (error) {
    setDriver({ phase: "paused", steps, stage, error: errorText(error) });
    void queryClient.invalidateQueries({ queryKey: QK.pipeline });
  }
}

/**
 * Starts the driver, or joins the run already in progress. A restart request while running
 * is applied before the next step. Uses a Web Lock so only one tab drives at a time.
 */
export function startPipelineDriver(
  actor: backendInterface,
  queryClient: QueryClient,
  mode: DriverMode = "continue",
): Promise<void> {
  if (currentRun) {
    if (mode === "restart") restartRequested = true;
    return currentRun;
  }
  const run = async () => {
    const locks =
      typeof navigator !== "undefined" ? navigator.locks : undefined;
    if (!locks) {
      await driveLoop(actor, queryClient, mode);
      return;
    }
    await locks.request(LOCK_NAME, { ifAvailable: true }, async (lock) => {
      if (!lock) {
        setDriver({ phase: "elsewhere", steps: 0 });
        return;
      }
      await driveLoop(actor, queryClient, mode);
    });
  };
  currentRun = run().finally(() => {
    currentRun = null;
  });
  return currentRun;
}

/** Stable `kick(mode)` bound to the current actor; resolves when the run ends. */
export function usePipelineKick() {
  const { actor } = useBackendReady();
  const queryClient = useQueryClient();
  return useCallback(
    async (mode: DriverMode = "continue") => {
      if (!actor) return;
      await startPipelineDriver(actor, queryClient, mode);
    },
    [actor, queryClient],
  );
}

/** Mount once inside the signed-in, approved shell: resumes an unfinished pipeline on app open. */
export function useAutoPipeline() {
  const { actor, ready } = useBackendReady();
  const queryClient = useQueryClient();
  const status = usePipelineStatus();
  const uploadBusy = useUploadBusy();
  const triggered = useRef(false);
  const data = status.data;

  useEffect(() => {
    if (triggered.current || !ready || !actor || !data || uploadBusy) return;
    if (data.done) return;
    triggered.current = true;
    void startPipelineDriver(
      actor,
      queryClient,
      data.failedBatch ? "retry" : "continue",
    );
  }, [actor, ready, data, uploadBusy, queryClient]);

  return status;
}

/* ---------- Reply options ---------- */

export function useReplyOptionsPage(
  offset: bigint,
  limit: bigint,
  status: ReplyOptionStatus | null = null,
  groupRef: string | null = null,
) {
  return useBackendQuery<PageOf<ReplyOption>>(
    [
      ...QK.replyOptions,
      "page",
      offset.toString(),
      limit.toString(),
      status ?? "all",
      groupRef ?? "all",
    ],
    (a) => a.listReplyOptions(offset, limit, status, groupRef),
  );
}

export function useAllReplyOptions(status: ReplyOptionStatus | null = null) {
  return useBackendQuery<ReplyOption[]>(
    [...QK.replyOptions, "all", status ?? "all"],
    (a) => fetchAllPages((o, l) => a.listReplyOptions(o, l, status, null)),
  );
}

export interface ReviewReplyVars {
  id: bigint;
  decision: ReplyDecision;
  note?: string;
}

const REPLY_REVIEW_KEYS = [QK.replyOptions, QK.serverPack, QK.pipeline];

export function useReviewReplyOption() {
  return useBackendMutation<ReviewReplyVars, ReplyOption>(
    async (a, v) =>
      unwrap(await a.reviewReplyOption(v.id, v.decision, v.note ?? null)),
    REPLY_REVIEW_KEYS,
  );
}

export function useBatchApproveReplyOptions() {
  return useBackendMutation<bigint[], BatchApproveResult>(
    async (a, ids) => unwrap(await a.batchApproveReplyOptions(ids)),
    REPLY_REVIEW_KEYS,
  );
}

/* ---------- Group mapping views (auto and manual mappings) ---------- */

export function useGroupMappingViews() {
  return useBackendQuery<GroupMappingView[]>([...QK.groupViews, "all"], (a) =>
    fetchAllPages((o, l) => a.listGroupMappingViews(o, l)),
  );
}
