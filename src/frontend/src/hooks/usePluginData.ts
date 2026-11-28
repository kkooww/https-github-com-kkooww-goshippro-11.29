import type {
  FeedbackInput,
  FeedbackRecord,
  FeedbackReviewState,
  GroupMapping,
  GroupMappingImportResult,
  GroupMappingInput,
  GroupMappingRow,
  PackExportMeta,
  PluginAccessKeyCreated,
  PluginAccessKeyView,
  PluginPack as ServerPluginPack,
  backendInterface,
} from "@/backend";
import { errorText, unwrap } from "@/lib/format";
import { buildPluginPack, makePackVersion } from "@/lib/pluginPack";
import type { PluginPack } from "@/lib/pluginTypes";
import {
  type QueryKey,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";
import { QK, useBackendQuery, useBackendReady } from "./useBackend";
import { useMustEscalateTopics } from "./useKnowledge";
import { useGroupMappingViews } from "./usePipeline";
import { usePlanCenter } from "./usePlanCenter";

export type { ServerPluginPack };

const PAGE_SIZE = 200n;
const MAX_PAGES = 500;

/** Root query keys of the plugin data; mutations invalidate by prefix. */
export const PLUGIN_QK = {
  groups: ["groupMappings"],
  feedback: ["feedbackRecords"],
  lastExport: ["lastPackExport"],
} as const satisfies Record<string, QueryKey>;

interface PageLike<T> {
  items: T[];
  nextOffset?: bigint;
}

/** Follows nextOffset until every page has been fetched. */
async function fetchAll<T>(
  fetchPage: (offset: bigint, limit: bigint) => Promise<PageLike<T>>,
): Promise<T[]> {
  const all: T[] = [];
  let offset = 0n;
  for (let i = 0; i < MAX_PAGES; i++) {
    const page = await fetchPage(offset, PAGE_SIZE);
    all.push(...page.items);
    if (page.nextOffset === undefined || page.nextOffset <= offset) break;
    offset = page.nextOffset;
  }
  return all;
}

/** Mutation that invalidates key prefixes on success and shows errors as a toast. */
function usePluginMutation<TVars, TData>(
  fn: (actor: backendInterface, vars: TVars) => Promise<TData>,
  invalidate: QueryKey[],
) {
  const { actor } = useBackendReady();
  const queryClient = useQueryClient();
  return useMutation<TData, Error, TVars>({
    mutationFn: async (vars) => {
      if (!actor) throw new Error("后端尚未就绪,请稍后重试");
      return fn(actor, vars);
    },
    onSuccess: () => {
      for (const key of invalidate) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
    onError: (error) => {
      toast.error(errorText(error));
    },
  });
}

/* ---------- Group mappings ---------- */

export function useGroupMappings() {
  return useBackendQuery<GroupMapping[]>([...PLUGIN_QK.groups, "all"], (a) =>
    fetchAll((o, l) => a.listGroupMappings(o, l)),
  );
}

export function useUpsertGroupMapping() {
  return usePluginMutation<GroupMappingInput, GroupMapping>(
    async (a, input) => unwrap(await a.upsertGroupMapping(input)),
    [PLUGIN_QK.groups, QK.groupViews],
  );
}

export function useDeleteGroupMapping() {
  return usePluginMutation<bigint, null>(
    async (a, id) => unwrap(await a.deleteGroupMapping(id)),
    [PLUGIN_QK.groups, QK.groupViews],
  );
}

export function useImportGroupMappings() {
  return usePluginMutation<GroupMappingRow[], GroupMappingImportResult>(
    async (a, rows) => unwrap(await a.importGroupMappings(rows)),
    [PLUGIN_QK.groups, QK.groupViews],
  );
}

/* ---------- Feedback records ---------- */

export function useFeedbackRecords(state?: FeedbackReviewState) {
  return useBackendQuery<FeedbackRecord[]>(
    [...PLUGIN_QK.feedback, "all", state ?? "all"],
    (a) => fetchAll((o, l) => a.listFeedbackRecords(o, l, state ?? null)),
  );
}

export function useImportFeedbackRecords() {
  return usePluginMutation<FeedbackInput[], { added: bigint; skipped: bigint }>(
    async (a, records) => {
      // Backend accepts at most 500 records per call; import in sequence.
      const batchSize = 500;
      let added = 0n;
      let skipped = 0n;
      for (let i = 0; i < records.length; i += batchSize) {
        const res = unwrap(
          await a.importFeedbackRecords(records.slice(i, i + batchSize)),
        );
        added += res.added;
        skipped += res.skipped;
      }
      return { added, skipped };
    },
    [PLUGIN_QK.feedback],
  );
}

export interface ReviewFeedbackVars {
  id: string;
  state: FeedbackReviewState;
  note?: string;
}

export function useReviewFeedback() {
  return usePluginMutation<ReviewFeedbackVars, FeedbackRecord>(
    async (a, v) =>
      unwrap(await a.reviewFeedbackRecord(v.id, v.state, v.note ?? null)),
    [PLUGIN_QK.feedback],
  );
}

/* ---------- Pack export log ---------- */

export function useLastPackExport() {
  return useBackendQuery<PackExportMeta | null>(PLUGIN_QK.lastExport, (a) =>
    a.getLastPackExport(),
  );
}

export interface RecordPackExportVars {
  version: string;
  generatedAt: bigint;
  approvedOptionIds: string[];
}

export function useRecordPackExport() {
  return usePluginMutation<RecordPackExportVars, PackExportMeta>(
    async (a, v) =>
      unwrap(
        await a.recordPackExport(v.version, v.generatedAt, v.approvedOptionIds),
      ),
    [PLUGIN_QK.lastExport],
  );
}

/* ---------- Plugin access keys and server-built pack ---------- */

export function usePluginKeys() {
  return useBackendQuery<PluginAccessKeyView[]>(QK.pluginKeys, (a) =>
    a.listPluginKeys(),
  );
}

export function useCreatePluginKey() {
  return usePluginMutation<string, PluginAccessKeyCreated>(
    async (a, name) => unwrap(await a.createPluginKey(name)),
    [QK.pluginKeys],
  );
}

export function useRevokePluginKey() {
  return usePluginMutation<bigint, null>(
    async (a, id) => unwrap(await a.revokePluginKey(id)),
    [QK.pluginKeys],
  );
}

/** The pack the backend serves at GET /plugin/pack (approved, non-expired reply options). */
export function useServerPluginPack() {
  return useBackendQuery<ServerPluginPack>(QK.serverPack, async (a) =>
    unwrap(await a.getPluginPack()),
  );
}

/* ---------- Built pack ---------- */

/** Plan scenarios, group mappings and escalate topics combined into a plugin pack. */
export function usePluginPack() {
  const { ready } = useBackendReady();
  const plans = usePlanCenter();
  // Views include the mappings the pipeline matched automatically as well as manual ones.
  const groups = useGroupMappingViews();
  const escalate = useMustEscalateTopics();

  const scenarios = plans.scenarios;
  const viewsData = groups.data;
  const escalateData = escalate.data;

  const pack = useMemo<PluginPack | undefined>(() => {
    if (!scenarios || !viewsData || !escalateData) return undefined;
    const now = new Date();
    return buildPluginPack({
      scenarios,
      groups: viewsData.map((v) => v.mapping),
      escalateTopics: escalateData,
      version: makePackVersion(now),
      generatedAt: now,
    });
  }, [scenarios, viewsData, escalateData]);

  const failed = [groups, escalate].find((q) => q.isError);
  const isError = plans.isError || failed !== undefined;
  return {
    pack,
    isLoading: !isError && (!ready || plans.isLoading || !pack),
    isError,
    error: plans.error ?? failed?.error,
    refetch: () => {
      plans.refetch();
      void groups.refetch();
      void escalate.refetch();
    },
  };
}
