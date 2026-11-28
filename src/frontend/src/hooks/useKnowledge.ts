import type {
  Case,
  CaseInput,
  CaseSubmitResult,
  DraftSuggestions,
  EscalateTopic,
  KnowledgeStatus,
  Page,
  ReviewAction,
  ReviewTarget,
  Rule,
  RuleInput,
  SearchResult,
  Template,
  TemplateInput,
  UnmatchedGroup,
} from "@/backend";
import { unwrap } from "@/lib/format";
import type { PageOf, PageParams } from "@/lib/types";
import { QK, useBackendMutation, useBackendQuery } from "./useBackend";

const big = (n: number) => BigInt(n);

/* ---------- Cases ---------- */

export function useCases({ offset, limit }: PageParams) {
  return useBackendQuery<PageOf<Case>>(
    [...QK.cases, "list", offset, limit],
    (a) => a.listCases(big(offset), big(limit)),
  );
}

export function useCase(id: bigint | null) {
  return useBackendQuery<Case | null>(
    [...QK.cases, "one", id?.toString() ?? "none"],
    (a) => (id === null ? Promise.resolve(null) : a.getCase(id)),
    { enabled: id !== null },
  );
}

export function useSubmitCase() {
  return useBackendMutation<CaseInput, CaseSubmitResult>(
    async (a, input) => unwrap(await a.submitCase(input)),
    [QK.cases, QK.overview, QK.revisions, QK.search],
  );
}

export function useUpdateCase() {
  return useBackendMutation<{ id: bigint; input: CaseInput }, CaseSubmitResult>(
    async (a, v) => unwrap(await a.updateCase(v.id, v.input)),
    [QK.cases, QK.overview, QK.revisions, QK.search],
  );
}

export function useSuggestCaseDrafts() {
  return useBackendMutation<
    { groupRef: string; startTime?: bigint; limit: number },
    DraftSuggestions
  >(async (a, v) =>
    unwrap(
      await a.suggestCaseDrafts(v.groupRef, v.startTime ?? null, big(v.limit)),
    ),
  );
}

export function useUnmatchedGroups() {
  return useBackendQuery<UnmatchedGroup[]>(
    [...QK.upload, "unmatchedGroups"],
    (a) => a.listUnmatchedGroups(),
  );
}

/* ---------- Rules ---------- */

export function useRules({ offset, limit }: PageParams) {
  return useBackendQuery<PageOf<Rule>>(
    [...QK.rules, "list", offset, limit],
    (a) => a.listRules(big(offset), big(limit)),
  );
}

export function useRule(id: bigint | null) {
  return useBackendQuery<Rule | null>(
    [...QK.rules, "one", id?.toString() ?? "none"],
    (a) => (id === null ? Promise.resolve(null) : a.getRule(id)),
    { enabled: id !== null },
  );
}

const RULE_KEYS = [
  QK.rules,
  QK.templates,
  QK.overview,
  QK.revisions,
  QK.search,
];

export function useCreateRule() {
  return useBackendMutation<RuleInput, bigint>(
    async (a, input) => unwrap(await a.createRule(input)),
    RULE_KEYS,
  );
}

export function useUpdateRule() {
  return useBackendMutation<{ id: bigint; input: RuleInput }, null>(
    async (a, v) => unwrap(await a.updateRule(v.id, v.input)),
    RULE_KEYS,
  );
}

export function useSetRuleStatus() {
  return useBackendMutation<{ id: bigint; status: KnowledgeStatus }, null>(
    async (a, v) => unwrap(await a.setRuleStatus(v.id, v.status)),
    RULE_KEYS,
  );
}

/* ---------- Templates ---------- */

export function useTemplates({ offset, limit }: PageParams) {
  return useBackendQuery<Page>([...QK.templates, "list", offset, limit], (a) =>
    a.listTemplates(big(offset), big(limit)),
  );
}

export function useCreateTemplate() {
  return useBackendMutation<TemplateInput, bigint>(
    async (a, input) => unwrap(await a.createTemplate(input)),
    RULE_KEYS,
  );
}

export function useUpdateTemplate() {
  return useBackendMutation<{ id: bigint; input: TemplateInput }, null>(
    async (a, v) => unwrap(await a.updateTemplate(v.id, v.input)),
    RULE_KEYS,
  );
}

export function useSetTemplateStatus() {
  return useBackendMutation<{ id: bigint; status: KnowledgeStatus }, null>(
    async (a, v) => unwrap(await a.setTemplateStatus(v.id, v.status)),
    RULE_KEYS,
  );
}

/* ---------- Review & search ---------- */

export interface ReviewVars {
  target: ReviewTarget;
  id: bigint;
  action: ReviewAction;
  note: string;
}

/** Approve, reject or send back a case, rule or template. */
export function useReviewItem() {
  return useBackendMutation<ReviewVars, null>(
    async (a, v) =>
      unwrap(await a.reviewItem(v.target, v.id, v.action, v.note)),
    [QK.cases, QK.rules, QK.templates, QK.overview, QK.revisions, QK.search],
  );
}

export interface SearchVars {
  customerScope: string;
  topic: string | null;
  keyword: string;
}

export function useSearchKnowledge(vars: SearchVars, enabled = true) {
  return useBackendQuery<SearchResult>(
    [...QK.search, vars.customerScope, vars.topic, vars.keyword],
    (a) => a.searchKnowledge(vars.customerScope, vars.topic, vars.keyword),
    { enabled },
  );
}

export function useMustEscalateTopics() {
  return useBackendQuery<EscalateTopic[]>(QK.mustEscalate, (a) =>
    a.listMustEscalateTopics(),
  );
}

export type { Template };
