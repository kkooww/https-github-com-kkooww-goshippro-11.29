import { normalizeName } from "@/lib/pluginPack";
import {
  APPROVED_TEXT,
  COMMON_CUSTOMER_KEY,
  type PackOption,
  type PackScenario,
  type PluginPack,
} from "@/lib/pluginTypes";

export const MAX_SUGGESTIONS = 3;

export interface SuggestionItem {
  option: PackOption;
  /** Every source is approved; always true for items returned in `suggestions`. */
  approvedStatus: "approved";
}

export type SuggestionDecision =
  | { type: "groupNotMatched" }
  | { type: "mustTransfer"; topic: string; label: string; reasonZh: string }
  | { type: "insufficient"; topicLabel?: string }
  | {
      type: "suggestions";
      scenario: PackScenario;
      customerName: string;
      suggestions: SuggestionItem[];
    };

const ASCII_WORD = /^[a-z0-9]+$/;

function keywordInText(textLower: string, k: string): boolean {
  if (!ASCII_WORD.test(k)) return textLower.includes(k);
  let from = 0;
  for (;;) {
    const idx = textLower.indexOf(k, from);
    if (idx < 0) return false;
    const before = idx === 0 ? "" : textLower.charAt(idx - 1);
    const after = textLower.charAt(idx + k.length);
    if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)) return true;
    from = idx + 1;
  }
}

function matchedKeywords(textLower: string, keywords: string[]): string[] {
  const hits: string[] = [];
  for (const raw of keywords) {
    const k = raw.trim().toLowerCase();
    if (k !== "" && keywordInText(textLower, k) && !hits.includes(k))
      hits.push(k);
  }
  return hits;
}

/**
 * Group matched but no customer message yet: the customer's best approved
 * scenario (or common as fallback) with up to 3 approved suggestions.
 */
export function previewForGroup(
  pack: PluginPack,
  groupName: string,
): SuggestionDecision | undefined {
  const wanted = normalizeName(groupName);
  if (wanted === "") return undefined;
  const group = pack.groups.find((g) => normalizeName(g.groupName) === wanted);
  if (!group) return { type: "groupNotMatched" };
  const ranked = (customerKey: string) =>
    pack.scenarios
      .filter((s) => s.customerKey === customerKey && s.evidenceSufficient)
      .map((s) => ({
        scenario: s,
        options: s.options.filter(optionIsApproved),
      }))
      .filter((x) => x.options.length > 0)
      .sort((a, b) => b.options.length - a.options.length);
  const pool = ranked(group.customerKey);
  const picked: PackOption[] = [];
  let first: PackScenario | null = null;
  for (const entry of pool) {
    for (const option of entry.options) {
      if (picked.length >= MAX_SUGGESTIONS) break;
      if (!picked.some((p) => p.id === option.id)) {
        picked.push(option);
        first = first ?? entry.scenario;
      }
    }
  }
  if (!first || picked.length === 0) return undefined;
  return {
    type: "suggestions",
    scenario: first,
    customerName: group.customerName,
    suggestions: picked.map((option) => ({
      option,
      approvedStatus: "approved",
    })),
  };
}

const score = (hits: string[]) => hits.reduce((sum, k) => sum + k.length, 0);

function optionIsApproved(option: PackOption): boolean {
  return (
    option.draft.trim() !== "" &&
    option.sources.length > 0 &&
    option.sources.every(
      (s) => s.approvedStatus.trim().toLowerCase() === APPROVED_TEXT,
    )
  );
}

/**
 * Mirrors the plugin decision order: group match, must-escalate keywords,
 * scenario keywords (common or the group's customer), evidence check.
 */
export function decideSuggestion(
  pack: PluginPack,
  groupName: string,
  incomingText: string,
): SuggestionDecision {
  const wanted = normalizeName(groupName);
  const group =
    wanted === ""
      ? undefined
      : pack.groups.find((g) => normalizeName(g.groupName) === wanted);
  if (!group) return { type: "groupNotMatched" };

  const lower = incomingText.toLowerCase();

  let escalate: (typeof pack.mustEscalate)[number] | null = null;
  let escalateScore = 0;
  for (const item of pack.mustEscalate) {
    const hits = matchedKeywords(lower, item.keywords);
    const s = score(hits);
    if (hits.length > 0 && s > escalateScore) {
      escalate = item;
      escalateScore = s;
    }
  }
  if (escalate) {
    return {
      type: "mustTransfer",
      topic: escalate.topic,
      label: escalate.label,
      reasonZh: escalate.reasonZh,
    };
  }

  let best: PackScenario | null = null;
  let bestScore = 0;
  let bestSpecific = false;
  for (const scenario of pack.scenarios) {
    const specific = scenario.customerKey === group.customerKey;
    if (!specific && scenario.customerKey !== COMMON_CUSTOMER_KEY) continue;
    const hits = matchedKeywords(lower, scenario.keywords);
    if (hits.length === 0) continue;
    const s = score(hits);
    if (s > bestScore || (s === bestScore && specific && !bestSpecific)) {
      best = scenario;
      bestScore = s;
      bestSpecific = specific;
    }
  }
  if (!best || !best.evidenceSufficient) {
    return { type: "insufficient", topicLabel: best?.topicLabel };
  }
  const suggestions: SuggestionItem[] = best.options
    .filter(optionIsApproved)
    .slice(0, MAX_SUGGESTIONS)
    .map((option) => ({ option, approvedStatus: "approved" }));
  if (suggestions.length === 0) {
    return { type: "insufficient", topicLabel: best.topicLabel };
  }
  return {
    type: "suggestions",
    scenario: best,
    customerName: group.customerName,
    suggestions,
  };
}
