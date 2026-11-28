import { ReplyDecision, type ReplyOption, ReplyOptionStatus } from "@/backend";
import { ToneBadge } from "@/components/Badges";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useReviewReplyOption } from "@/hooks/usePipeline";
import { errorText, formatCount, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Check, ShieldAlert, UserRoundCog, X } from "lucide-react";
import { toast } from "sonner";
import { SourceCaseSummary } from "./SourceCaseSummary";
import { STATUS_LABEL, approveBlockReason } from "./approvalRules";

const STATUS_TONE = {
  [ReplyOptionStatus.pendingReview]: "pending",
  [ReplyOptionStatus.approved]: "approved",
  [ReplyOptionStatus.rejected]: "high",
  [ReplyOptionStatus.expired]: "expired",
} as const;

export function ReplyOptionCard({
  option,
  index,
  groupLabel,
  selected,
  onSelectedChange,
}: {
  option: ReplyOption;
  index: number;
  groupLabel: string;
  selected: boolean;
  onSelectedChange: (checked: boolean) => void;
}) {
  const review = useReviewReplyOption();
  const blockReason = approveBlockReason(option);
  const pending = option.status === ReplyOptionStatus.pendingReview;
  const acting = review.isPending ? review.variables?.decision : undefined;

  function decide(decision: ReplyDecision) {
    review.mutate(
      { id: option.id, decision },
      {
        onSuccess: () =>
          toast.success(
            decision === ReplyDecision.approve
              ? `已批准回复选项 #${formatCount(option.id)}`
              : `已驳回回复选项 #${formatCount(option.id)}`,
          ),
        onError: (error) => toast.error(`操作失败:${errorText(error)}`),
      },
    );
  }

  return (
    <article
      data-ocid={`approvals.item.${index}`}
      className={cn(
        "rounded-lg border bg-card p-4 shadow-subtle transition-colors",
        selected && "border-primary",
        option.escalate && "rail-high",
      )}
    >
      <header className="flex flex-wrap items-start gap-3">
        {pending && (
          <Checkbox
            checked={selected}
            disabled={blockReason !== null}
            onCheckedChange={(c) => onSelectedChange(c === true)}
            aria-label={
              blockReason ?? `选择回复选项 #${formatCount(option.id)} 批量批准`
            }
            title={blockReason ?? undefined}
            data-ocid={`approvals.checkbox.${index}`}
            className="mt-0.5"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-xs text-muted-foreground">
              #{formatCount(option.id)}
            </span>
            <h3 className="font-display text-sm font-semibold break-words">
              {option.scenario || option.topic}
            </h3>
            <ToneBadge tone={STATUS_TONE[option.status]}>
              {STATUS_LABEL[option.status]}
            </ToneBadge>
            {option.unverified && <ToneBadge tone="mid">待核实</ToneBadge>}
            {option.escalate && <ToneBadge tone="escalated">转人工</ToneBadge>}
            {option.privacyFlagged && (
              <ToneBadge tone="high">隐私拦截</ToneBadge>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground break-words">
            群:{groupLabel} · 主题:{option.topic} · 生成于{" "}
            {formatDateTime(option.createdAt)}
            {option.expiresAt !== undefined &&
              ` · 有效期至 ${formatDateTime(option.expiresAt)}`}
          </p>
        </div>
      </header>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="space-y-3">
          {option.escalate ? (
            <div
              data-ocid={`approvals.escalate_notice.${index}`}
              className="flex gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm"
            >
              <UserRoundCog
                className="mt-0.5 size-4 shrink-0 text-destructive"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">转人工</p>
                <p className="text-muted-foreground">
                  此事项须由人工处理,不提供回复草稿,也不会进入插件建议。
                </p>
              </div>
            </div>
          ) : (
            <div>
              <p className="mb-1 text-xs font-medium text-muted-foreground">
                回复草稿 · 客户原语言({option.language})
              </p>
              <p
                lang={option.language}
                className="whitespace-pre-wrap break-words rounded-md border bg-muted/50 p-3 text-sm leading-relaxed"
              >
                {option.draftText}
              </p>
            </div>
          )}
          {option.privacyFlagged && (
            <p className="flex items-center gap-1.5 text-xs text-destructive">
              <ShieldAlert className="size-3.5" aria-hidden="true" />
              检测到隐私信息,已拦截,不可批准。
            </p>
          )}
        </div>

        <div className="space-y-3 text-sm">
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              决策理由
            </p>
            <p className="break-words leading-relaxed">{option.rationaleZh}</p>
          </div>
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              依据({formatCount(option.evidence.length)} 条证据)
            </p>
            <p className="break-words leading-relaxed text-muted-foreground">
              {option.basisSummary || "未记录依据"}
            </p>
          </div>
          <SourceCaseSummary caseId={option.caseId} index={index} />
        </div>
      </div>

      {pending && (
        <footer className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t pt-3">
          {blockReason && (
            <span className="mr-auto text-xs text-muted-foreground">
              {blockReason}
            </span>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={review.isPending}
            onClick={() => decide(ReplyDecision.reject)}
            data-ocid={`approvals.reject_button.${index}`}
          >
            <X className="size-3.5" aria-hidden="true" />
            {acting === ReplyDecision.reject ? "驳回中…" : "驳回"}
          </Button>
          {!option.escalate && (
            <Button
              type="button"
              size="sm"
              disabled={review.isPending || blockReason !== null}
              onClick={() => decide(ReplyDecision.approve)}
              data-ocid={`approvals.approve_button.${index}`}
            >
              <Check className="size-3.5" aria-hidden="true" />
              {acting === ReplyDecision.approve ? "批准中…" : "批准"}
            </Button>
          )}
        </footer>
      )}
    </article>
  );
}
