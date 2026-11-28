import {
  type CaseStatus,
  ExceptionKind,
  type KnowledgeStatus,
  type ReviewState,
  RiskLevel,
  ShadowOutcome,
  type StepState,
  UploadStatus,
} from "@/backend";
import {
  CASE_STATUS_LABEL,
  EXCEPTION_KIND_LABEL,
  KNOWLEDGE_STATUS_LABEL,
  REVIEW_STATE_LABEL,
  RISK_LABEL,
  SHADOW_OUTCOME_LABEL,
  STEP_STATE_LABEL,
  UPLOAD_STATUS_LABEL,
} from "@/lib/labels";
import { cn } from "@/lib/utils";

const BASE =
  "inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap";

type Tone =
  | "high"
  | "mid"
  | "low"
  | "approved"
  | "pending"
  | "expired"
  | "escalated";

const TONE_CLASS: Record<Tone, string> = {
  high: "badge-risk-high",
  mid: "badge-risk-mid",
  low: "badge-risk-low",
  approved: "badge-status-approved",
  pending: "badge-status-pending",
  expired: "badge-status-expired",
  escalated: "badge-status-escalated",
};

/** Generic tinted badge; always pass visible text so colour is never the only signal. */
export function ToneBadge({
  tone,
  children,
  className,
}: {
  tone: Tone;
  children: string;
  className?: string;
}) {
  return (
    <span className={cn(BASE, TONE_CLASS[tone], className)}>{children}</span>
  );
}

const RISK_TONE: Record<RiskLevel, Tone> = {
  high: "high",
  medium: "mid",
  low: "low",
};

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  return <ToneBadge tone={RISK_TONE[risk]}>{RISK_LABEL[risk]}</ToneBadge>;
}

/** Left rail class for a table row or card by risk. */
export function riskRailClass(risk: RiskLevel): string {
  return risk === RiskLevel.high
    ? "rail-high"
    : risk === RiskLevel.medium
      ? "rail-mid"
      : "rail-low";
}

const REVIEW_TONE: Record<ReviewState, Tone> = {
  draft: "expired",
  pendingReview: "pending",
  sentBack: "mid",
  approved: "approved",
  rejected: "high",
};

export function ReviewStateBadge({ state }: { state: ReviewState }) {
  return (
    <ToneBadge tone={REVIEW_TONE[state]}>{REVIEW_STATE_LABEL[state]}</ToneBadge>
  );
}

const KNOWLEDGE_TONE: Record<KnowledgeStatus, Tone> = {
  draft: "expired",
  pendingReview: "pending",
  approved: "approved",
  paused: "mid",
  expired: "expired",
};

export function KnowledgeStatusBadge({ status }: { status: KnowledgeStatus }) {
  return (
    <ToneBadge tone={KNOWLEDGE_TONE[status]}>
      {KNOWLEDGE_STATUS_LABEL[status]}
    </ToneBadge>
  );
}

const CASE_TONE: Record<CaseStatus, Tone> = {
  unanswered: "high",
  acknowledged: "pending",
  unverified: "mid",
  waitingInternal: "pending",
  waitingCustomer: "pending",
  substantiveReply: "approved",
  handledAwaitingNotice: "mid",
  closed: "expired",
};

export function CaseStatusBadge({ status }: { status: CaseStatus }) {
  return (
    <ToneBadge tone={CASE_TONE[status]}>{CASE_STATUS_LABEL[status]}</ToneBadge>
  );
}

export function ExceptionKindBadge({ kind }: { kind: ExceptionKind }) {
  return (
    <ToneBadge tone={kind === ExceptionKind.conflict ? "high" : "mid"}>
      {EXCEPTION_KIND_LABEL[kind]}
    </ToneBadge>
  );
}

export function ShadowOutcomeBadge({ outcome }: { outcome: ShadowOutcome }) {
  return (
    <ToneBadge
      tone={outcome === ShadowOutcome.escalate ? "escalated" : "approved"}
    >
      {SHADOW_OUTCOME_LABEL[outcome]}
    </ToneBadge>
  );
}

const STEP_TONE: Record<StepState, Tone> = {
  notStarted: "expired",
  inProgress: "pending",
  partial: "mid",
  done: "approved",
};

export function StepStateBadge({ state }: { state: StepState }) {
  return (
    <ToneBadge tone={STEP_TONE[state]}>{STEP_STATE_LABEL[state]}</ToneBadge>
  );
}

export function UploadStatusBadge({ status }: { status: UploadStatus }) {
  return (
    <ToneBadge tone={status === UploadStatus.finished ? "approved" : "pending"}>
      {UPLOAD_STATUS_LABEL[status]}
    </ToneBadge>
  );
}
