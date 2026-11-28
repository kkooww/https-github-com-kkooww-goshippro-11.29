import type {
  EvalCase,
  EvalCaseInput,
  EvalRun,
  ExceptionInput,
  ExceptionItem,
  Overview,
  Revision,
  ShadowLabel,
  ShadowRecord,
  ShadowResult,
  Snapshot,
} from "@/backend";
import { unwrap } from "@/lib/format";
import type { PageOf, PageParams } from "@/lib/types";
import {
  ALL_KNOWLEDGE_KEYS,
  QK,
  useBackendMutation,
  useBackendQuery,
} from "./useBackend";

const big = (n: number) => BigInt(n);

/* ---------- Overview ---------- */

export function useOverview() {
  return useBackendQuery<Overview>(QK.overview, (a) => a.getOverview());
}

/* ---------- Exceptions ---------- */

export function useExceptions({ offset, limit }: PageParams) {
  return useBackendQuery<PageOf<ExceptionItem>>(
    [...QK.exceptions, "list", offset, limit],
    (a) => a.listExceptions(big(offset), big(limit)),
  );
}

export function useAddException() {
  return useBackendMutation<ExceptionInput, bigint>(
    async (a, input) => unwrap(await a.addException(input)),
    [QK.exceptions, QK.overview],
  );
}

export function useResolveException() {
  return useBackendMutation<
    { id: bigint; resolution: string; handled: boolean },
    null
  >(
    async (a, v) =>
      unwrap(await a.resolveException(v.id, v.resolution, v.handled)),
    [QK.exceptions, QK.overview],
  );
}

/* ---------- Shadow reply ---------- */

export function useShadowRecords({ offset, limit }: PageParams) {
  return useBackendQuery<PageOf<ShadowRecord>>(
    [...QK.shadow, "list", offset, limit],
    (a) => a.listShadowRecords(big(offset), big(limit)),
  );
}

export function useShadowPaused() {
  return useBackendQuery<boolean>(QK.shadowPaused, (a) => a.isShadowPaused());
}

export function useShadowReply() {
  return useBackendMutation<
    { customerMessage: string; customerScope: string },
    ShadowResult
  >(
    async (a, v) =>
      unwrap(await a.shadowReply(v.customerMessage, v.customerScope)),
    [QK.shadow, QK.overview],
  );
}

export function useLabelShadowRecord() {
  return useBackendMutation<
    { id: bigint; label: ShadowLabel; note: string | null },
    null
  >(
    async (a, v) => unwrap(await a.labelShadowRecord(v.id, v.label, v.note)),
    [QK.shadow],
  );
}

export function useSetShadowPaused() {
  return useBackendMutation<boolean, null>(
    async (a, paused) => unwrap(await a.setShadowPaused(paused)),
    [QK.shadowPaused, QK.overview],
  );
}

/* ---------- Evaluation ---------- */

export function useEvalCases({ offset, limit }: PageParams) {
  return useBackendQuery<PageOf<EvalCase>>(
    [...QK.evalCases, "list", offset, limit],
    (a) => a.listEvalCases(big(offset), big(limit)),
  );
}

export function useAddEvalCase() {
  return useBackendMutation<EvalCaseInput, bigint>(
    async (a, input) => unwrap(await a.addEvalCase(input)),
    [QK.evalCases],
  );
}

export function useEvalRuns({ offset, limit }: PageParams) {
  return useBackendQuery<PageOf<EvalRun>>(
    [...QK.evalRuns, "list", offset, limit],
    (a) => a.listEvalRuns(big(offset), big(limit)),
  );
}

export function useRunEvaluation() {
  return useBackendMutation<void, EvalRun>(
    async (a) => unwrap(await a.runEvaluation()),
    [QK.evalRuns, QK.overview],
  );
}

/* ---------- Revisions & snapshots ---------- */

export function useRevisions({ offset, limit }: PageParams) {
  return useBackendQuery<PageOf<Revision>>(
    [...QK.revisions, "list", offset, limit],
    (a) => a.listRevisions(big(offset), big(limit)),
  );
}

export function useSnapshots({ offset, limit }: PageParams) {
  return useBackendQuery<PageOf<Snapshot>>(
    [...QK.snapshots, "list", offset, limit],
    (a) => a.listSnapshots(big(offset), big(limit)),
  );
}

export function useCreateSnapshot() {
  return useBackendMutation<string, bigint>(
    async (a, note) => unwrap(await a.createSnapshot(note)),
    [QK.snapshots, QK.revisions],
  );
}

export function useRollbackToSnapshot() {
  return useBackendMutation<bigint, null>(
    async (a, id) => unwrap(await a.rollbackToSnapshot(id)),
    ALL_KNOWLEDGE_KEYS,
  );
}
