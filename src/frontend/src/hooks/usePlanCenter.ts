import {
  type GroupMappingView,
  ReplyOptionStatus,
  type backendInterface,
} from "@/backend";
import { buildScenarios } from "@/lib/planCenter";
import { useMemo } from "react";
import { QK, useBackendQuery, useBackendReady } from "./useBackend";
import { useMustEscalateTopics } from "./useKnowledge";
import { useAllReplyOptions, useGroupMappingViews } from "./usePipeline";

/** groupRef → customer name, so an approved reply option lands in its customer's scenario. */
function replyScopeMap(views: GroupMappingView[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const view of views) {
    const ref = view.groupRef?.trim();
    const customer = view.mapping.customerName.trim();
    if (ref && customer) map.set(ref, customer);
    const name = view.mapping.groupName.trim();
    if (name && customer && !map.has(name)) map.set(name, customer);
  }
  return map;
}

const PAGE_SIZE = 200n;
const MAX_PAGES = 500;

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

function useAllCases() {
  return useBackendQuery([...QK.cases, "all"], (a: backendInterface) =>
    fetchAll((o, l) => a.listCases(o, l)),
  );
}

function useAllRules() {
  return useBackendQuery([...QK.rules, "all"], (a: backendInterface) =>
    fetchAll((o, l) => a.listRules(o, l)),
  );
}

function useAllTemplates() {
  return useBackendQuery([...QK.templates, "all"], (a: backendInterface) =>
    fetchAll((o, l) => a.listTemplates(o, l)),
  );
}

/** Combines cases, rules, templates, approved reply options and escalate topics into plan scenarios on the client. */
export function usePlanCenter() {
  const { ready } = useBackendReady();
  const cases = useAllCases();
  const rules = useAllRules();
  const templates = useAllTemplates();
  const escalate = useMustEscalateTopics();
  const replies = useAllReplyOptions(ReplyOptionStatus.approved);
  const views = useGroupMappingViews();

  const casesData = cases.data;
  const rulesData = rules.data;
  const templatesData = templates.data;
  const escalateData = escalate.data;
  const repliesData = replies.data;
  const viewsData = views.data;

  const scenarios = useMemo(
    () =>
      casesData &&
      rulesData &&
      templatesData &&
      escalateData &&
      repliesData &&
      viewsData
        ? buildScenarios({
            cases: casesData,
            rules: rulesData,
            templates: templatesData,
            escalateTopics: escalateData,
            replyOptions: repliesData,
            replyScopes: replyScopeMap(viewsData),
          })
        : undefined,
    [casesData, rulesData, templatesData, escalateData, repliesData, viewsData],
  );

  const queries = [cases, rules, templates, escalate, replies, views];
  const failed = queries.find((q) => q.isError);
  return {
    scenarios,
    // Queries are disabled until the actor exists, so also treat "no data yet" as loading.
    isLoading:
      !failed && (!ready || queries.some((q) => q.isLoading || !q.data)),
    isError: failed !== undefined,
    error: failed?.error,
    refetch: () => {
      for (const q of queries) void q.refetch();
    },
  };
}
