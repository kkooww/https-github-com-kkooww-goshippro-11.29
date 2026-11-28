import { type backendInterface, createActor } from "@/backend";
import { useActor } from "@caffeineai/core-infrastructure";
import {
  type QueryKey,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

/** Root query keys; mutations invalidate by prefix. */
export const QK = {
  overview: ["overview"],
  cases: ["cases"],
  rules: ["rules"],
  templates: ["templates"],
  exceptions: ["exceptions"],
  mustEscalate: ["mustEscalate"],
  search: ["search"],
  shadow: ["shadow"],
  shadowPaused: ["shadowPaused"],
  evalCases: ["evalCases"],
  evalRuns: ["evalRuns"],
  revisions: ["revisions"],
  snapshots: ["snapshots"],
  upload: ["upload"],
  access: ["access"],
  auth: ["auth"],
  pipeline: ["pipeline"],
  replyOptions: ["replyOptions"],
  groupMappings: ["groupMappings"],
  groupViews: ["groupMappingViews"],
  pluginKeys: ["pluginKeys"],
  serverPack: ["serverPluginPack"],
} as const satisfies Record<string, QueryKey>;

const FETCH_PAGE_SIZE = 200n;
const FETCH_MAX_PAGES = 500;

interface PageLike<T> {
  items: T[];
  nextOffset?: bigint;
}

/** Follows nextOffset (pages of 200) until every page has been fetched. */
export async function fetchAllPages<T>(
  fetchPage: (offset: bigint, limit: bigint) => Promise<PageLike<T>>,
): Promise<T[]> {
  const all: T[] = [];
  let offset = 0n;
  for (let i = 0; i < FETCH_MAX_PAGES; i++) {
    const page = await fetchPage(offset, FETCH_PAGE_SIZE);
    all.push(...page.items);
    if (page.nextOffset === undefined || page.nextOffset <= offset) break;
    offset = page.nextOffset;
  }
  return all;
}

export type InvalidateKeys = ReadonlyArray<QueryKey>;

export function useBackendReady() {
  const { actor, isFetching } = useActor(createActor);
  return { actor, ready: !!actor && !isFetching };
}

interface QueryOptions {
  enabled?: boolean;
  refetchInterval?: number | false;
}

/** Query that waits for the actor and passes it to `fn`. */
export function useBackendQuery<T>(
  key: QueryKey,
  fn: (actor: backendInterface) => Promise<T>,
  options: QueryOptions = {},
) {
  const { actor, ready } = useBackendReady();
  return useQuery<T>({
    queryKey: key,
    queryFn: async () => {
      if (!actor) throw new Error("后端尚未就绪,请稍后重试");
      return fn(actor);
    },
    enabled: ready && (options.enabled ?? true),
    refetchInterval: options.refetchInterval ?? false,
  });
}

/** Mutation that invalidates the listed key prefixes after success. */
export function useBackendMutation<TVars, TData>(
  fn: (actor: backendInterface, vars: TVars) => Promise<TData>,
  invalidate: InvalidateKeys = [],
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
  });
}

/** Everything that may change after a version rollback. */
export const ALL_KNOWLEDGE_KEYS: InvalidateKeys = [
  QK.cases,
  QK.rules,
  QK.templates,
  QK.exceptions,
  QK.search,
  QK.revisions,
  QK.snapshots,
  QK.overview,
  QK.replyOptions,
  QK.serverPack,
];

/** Everything the automatic pipeline generates (cases, rules, templates, reply options, group mappings, pack). */
export const PIPELINE_OUTPUT_KEYS: InvalidateKeys = [
  ...ALL_KNOWLEDGE_KEYS,
  QK.groupMappings,
  QK.groupViews,
  QK.mustEscalate,
];
