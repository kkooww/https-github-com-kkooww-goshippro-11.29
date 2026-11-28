import { CaseStatus, RiskLevel } from "@/backend";
import type { CaseInput, RoleRecord } from "@/backend";
import {
  dateInputToTimestamp,
  nowTimestamp,
  timestampToDateInput,
} from "@/lib/format";

export interface EvidenceRow {
  uid: string;
  groupRef: string;
  messageId: string;
}

export interface CaseFormState {
  customerKey: string;
  customerScope: string;
  topic: string;
  language: string;
  status: CaseStatus;
  risk: RiskLevel;
  startDate: string;
  endDate: string;
  customerIntent: string;
  knownFacts: string;
  internalActions: string;
  replyPoints: string;
  outcome: string;
  closureEvidence: string;
  tags: string;
  evidence: EvidenceRow[];
  scoreEvidence: string;
  scoreCompleteness: string;
  scoreReuse: string;
  speakerRole: string;
  itemOwner: string;
  customerFacingReplier: string;
  authorisedDecisionMaker: string;
}

let rowCounter = 0;
export function newEvidenceRow(groupRef = "", messageId = ""): EvidenceRow {
  rowCounter += 1;
  return { uid: `ev-${rowCounter}`, groupRef, messageId };
}

const lines = (text: string): string[] =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

export const joinLines = (items: string[]): string => items.join("\n");

const splitTags = (text: string): string[] =>
  text
    .split(/[,,、\n]/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

const clampScore = (text: string): bigint => {
  const n = Number.parseInt(text, 10);
  if (Number.isNaN(n)) return 0n;
  return BigInt(Math.min(100, Math.max(0, n)));
};

export function emptyForm(): CaseFormState {
  return {
    customerKey: "",
    customerScope: "",
    topic: "",
    language: "",
    status: CaseStatus.unanswered,
    risk: RiskLevel.low,
    startDate: timestampToDateInput(nowTimestamp()),
    endDate: "",
    customerIntent: "",
    knownFacts: "",
    internalActions: "",
    replyPoints: "",
    outcome: "",
    closureEvidence: "",
    tags: "",
    evidence: [newEvidenceRow()],
    scoreEvidence: "0",
    scoreCompleteness: "0",
    scoreReuse: "0",
    speakerRole: "",
    itemOwner: "",
    customerFacingReplier: "",
    authorisedDecisionMaker: "",
  };
}

export function caseToForm(c: CaseInput): CaseFormState {
  return {
    customerKey: c.customerKey,
    customerScope: c.customerScope,
    topic: c.topic,
    language: c.language,
    status: c.status,
    risk: c.risk,
    startDate: timestampToDateInput(c.startTime),
    endDate: timestampToDateInput(c.endTime),
    customerIntent: c.customerIntent,
    knownFacts: joinLines(c.knownFacts),
    internalActions: joinLines(c.internalActions),
    replyPoints: joinLines(c.replyPoints),
    outcome: c.outcome,
    closureEvidence: c.closureEvidence ?? "",
    tags: c.tags.join(", "),
    evidence:
      c.evidence.length > 0
        ? c.evidence.map((e) => newEvidenceRow(e.groupRef, e.messageId))
        : [newEvidenceRow()],
    scoreEvidence: c.scores.evidence.toString(),
    scoreCompleteness: c.scores.completeness.toString(),
    scoreReuse: c.scores.reuse.toString(),
    speakerRole: c.roles.speakerRole ?? "",
    itemOwner: c.roles.itemOwner ?? "",
    customerFacingReplier: c.roles.customerFacingReplier ?? "",
    authorisedDecisionMaker: c.roles.authorisedDecisionMaker ?? "",
  };
}

const opt = (text: string): string | undefined => {
  const t = text.trim();
  return t.length > 0 ? t : undefined;
};

/** Returns a Chinese validation message, or null when the form can be saved. */
export function validateForm(f: CaseFormState): string | null {
  if (!f.topic.trim()) return "请填写主题";
  if (!f.customerScope.trim()) return "请填写客户范围";
  if (splitTags(f.tags).length === 0) return "请至少填写一个标签";
  if (!f.evidence.some((e) => e.groupRef.trim() && e.messageId.trim()))
    return "请至少提供一条来源引用(群引用 + 消息 ID 引用)";
  return null;
}

export function formToInput(f: CaseFormState): CaseInput {
  const roles: RoleRecord = {
    speakerRole: opt(f.speakerRole),
    itemOwner: opt(f.itemOwner),
    customerFacingReplier: opt(f.customerFacingReplier),
    authorisedDecisionMaker: opt(f.authorisedDecisionMaker),
  };
  return {
    customerKey: f.customerKey.trim(),
    customerScope: f.customerScope.trim(),
    topic: f.topic.trim(),
    language: f.language.trim(),
    status: f.status,
    risk: f.risk,
    startTime: dateInputToTimestamp(f.startDate) ?? nowTimestamp(),
    endTime: dateInputToTimestamp(f.endDate),
    customerIntent: f.customerIntent.trim(),
    knownFacts: lines(f.knownFacts),
    internalActions: lines(f.internalActions),
    replyPoints: lines(f.replyPoints),
    outcome: f.outcome.trim(),
    closureEvidence: opt(f.closureEvidence),
    tags: splitTags(f.tags),
    evidence: f.evidence
      .filter((e) => e.groupRef.trim() && e.messageId.trim())
      .map((e) => ({
        groupRef: e.groupRef.trim(),
        messageId: e.messageId.trim(),
      })),
    scores: {
      evidence: clampScore(f.scoreEvidence),
      completeness: clampScore(f.scoreCompleteness),
      reuse: clampScore(f.scoreReuse),
    },
    roles,
  };
}

/** Turn a suggested draft into editable form state; the reviewer confirms before saving. */
export function draftToForm(
  input: CaseInput,
  defaultOwner?: string,
): CaseFormState {
  const base = caseToForm(input);
  return {
    ...base,
    itemOwner: base.itemOwner || defaultOwner || "",
  };
}
