import { type ReplyOption, ReplyOptionStatus } from "@/backend";

export const STATUS_LABEL: Record<ReplyOptionStatus, string> = {
  [ReplyOptionStatus.pendingReview]: "待审批",
  [ReplyOptionStatus.approved]: "已批准",
  [ReplyOptionStatus.rejected]: "已驳回",
  [ReplyOptionStatus.expired]: "已过期",
};

export type StatusFilter = ReplyOptionStatus | "all";

export const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: ReplyOptionStatus.pendingReview, label: "待审批" },
  { value: ReplyOptionStatus.approved, label: "已批准" },
  { value: ReplyOptionStatus.rejected, label: "已驳回" },
  { value: ReplyOptionStatus.expired, label: "已过期" },
  { value: "all", label: "全部状态" },
];

/** Why an option cannot be approved, or null when approval is allowed. */
export function approveBlockReason(option: ReplyOption): string | null {
  if (option.status !== ReplyOptionStatus.pendingReview)
    return "仅待审批选项可批准";
  if (option.escalate) return "转人工事项不可批准,请交由人工处理";
  if (option.privacyFlagged) return "隐私拦截,不可批准";
  return null;
}

export function isBatchSelectable(option: ReplyOption): boolean {
  return approveBlockReason(option) === null;
}
