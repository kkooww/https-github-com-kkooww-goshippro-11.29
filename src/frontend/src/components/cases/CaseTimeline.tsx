import type { Case } from "@/backend";
import {
  CaseStatusBadge,
  ReviewStateBadge,
  RiskBadge,
} from "@/components/Badges";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { COMMON_LABEL } from "@/lib/labels";
import type { ReactNode } from "react";
import { PrivacyAlert } from "./PrivacyAlert";
import { ReviewActions } from "./ReviewActions";

const UNKNOWN = "未知";

function Step({
  index,
  title,
  time,
  children,
}: {
  index: number;
  title: string;
  time?: string;
  children: ReactNode;
}) {
  return (
    <li
      className="group relative pb-5 pl-9 last:pb-0"
      data-ocid={`cases.timeline.item.${index}`}
    >
      <span
        aria-hidden="true"
        className="absolute top-0 left-0 flex size-6 items-center justify-center rounded-full border bg-card font-mono text-xs"
      >
        {index}
      </span>
      <span
        aria-hidden="true"
        className="absolute top-6 bottom-0 left-3 w-px bg-border group-last:hidden"
      />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-display text-sm font-semibold">{title}</h4>
        {time && (
          <span className="text-xs tabular-nums text-muted-foreground">
            {time}
          </span>
        )}
      </div>
      <div className="mt-1 text-sm">{children}</div>
    </li>
  );
}

const Plain = ({ text }: { text: string }) =>
  text.trim() ? (
    <p className="whitespace-pre-wrap break-words">{text}</p>
  ) : (
    <p className="text-muted-foreground">{COMMON_LABEL.noValue}</p>
  );

/** Pair each text with a stable id so duplicate lines still get unique keys. */
function keyed(items: string[]): { id: string; text: string }[] {
  const seen = new Map<string, number>();
  return items.map((text) => {
    const n = (seen.get(text) ?? 0) + 1;
    seen.set(text, n);
    return { id: `${text}#${n}`, text };
  });
}

const PlainList = ({ items }: { items: string[] }) =>
  items.length === 0 ? (
    <p className="text-muted-foreground">{COMMON_LABEL.noValue}</p>
  ) : (
    <ul className="list-disc space-y-0.5 pl-4">
      {keyed(items).map((t) => (
        <li key={t.id} className="whitespace-pre-wrap break-words">
          {t.text}
        </li>
      ))}
    </ul>
  );

function Field({ label, value }: { label: string; value?: string }) {
  return (
    <div className="min-w-0 rounded-md border bg-muted/40 px-2.5 py-1.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm font-medium">
        {value?.trim() ? value : UNKNOWN}
      </dd>
    </div>
  );
}

export function CaseTimeline({
  item,
  canReview,
  onEdit,
}: {
  item: Case;
  canReview: boolean;
  onEdit: () => void;
}) {
  return (
    <div className="space-y-4" data-ocid="cases.detail">
      <div className="flex flex-wrap items-center gap-1.5">
        <CaseStatusBadge status={item.status} />
        <RiskBadge risk={item.risk} />
        <ReviewStateBadge state={item.reviewState} />
        <span className="text-xs text-muted-foreground">
          客户 {item.customerKey || UNKNOWN} · 范围 {item.customerScope} · 语言{" "}
          {item.language || UNKNOWN}
        </span>
      </div>
      <PrivacyAlert flags={item.privacyFlags} />

      <section aria-label="角色" className="space-y-1.5">
        <h3 className="font-display text-sm font-semibold">四类角色</h3>
        <dl className="grid grid-cols-2 gap-2" data-ocid="cases.roles">
          <Field label="发言人角色" value={item.roles.speakerRole} />
          <Field label="事项负责人" value={item.roles.itemOwner} />
          <Field label="对客回复人" value={item.roles.customerFacingReplier} />
          <Field
            label="有权拍板人"
            value={item.roles.authorisedDecisionMaker}
          />
        </dl>
      </section>

      <section aria-label="事件时间线">
        <h3 className="mb-2 font-display text-sm font-semibold">事件时间线</h3>
        <ol data-ocid="cases.timeline">
          <Step
            index={1}
            title="客户原始诉求"
            time={formatDateTime(item.startTime)}
          >
            <Plain text={item.customerIntent} />
          </Step>
          <Step index={2} title="当时已知事实">
            <PlainList items={item.knownFacts} />
          </Step>
          <Step index={3} title="内部动作与风险">
            <PlainList items={item.internalActions} />
          </Step>
          <Step index={4} title="原对客回复">
            <PlainList items={item.replyPoints} />
          </Step>
          <Step
            index={5}
            title="后续反馈与结果"
            time={
              item.endTime === undefined
                ? undefined
                : formatDateTime(item.endTime)
            }
          >
            <Plain text={item.outcome} />
            {item.closureEvidence && (
              <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">
                关闭依据:{item.closureEvidence}
              </p>
            )}
          </Step>
        </ol>
      </section>

      <section aria-label="来源引用" className="space-y-1.5">
        <h3 className="font-display text-sm font-semibold">
          来源引用(仅群引用与消息 ID 引用)
        </h3>
        {item.evidence.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {COMMON_LABEL.noValue}
          </p>
        ) : (
          <ul className="space-y-1" data-ocid="cases.evidence">
            {item.evidence.map((e) => (
              <li
                key={`${e.groupRef}|${e.messageId}`}
                className="break-all rounded-sm bg-muted px-2 py-1 font-mono text-xs"
              >
                群 {e.groupRef} · 消息 {e.messageId}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="标签与评分" className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <h3 className="font-display text-sm font-semibold">标签</h3>
          <ul className="flex flex-wrap gap-1">
            {item.tags.length === 0 && (
              <li className="text-sm text-muted-foreground">
                {COMMON_LABEL.noValue}
              </li>
            )}
            {item.tags.map((t) => (
              <li
                key={t}
                className="break-all rounded-sm border bg-secondary px-1.5 py-0.5 text-xs"
              >
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-1.5">
          <h3 className="font-display text-sm font-semibold">评分</h3>
          <dl
            className="grid grid-cols-3 gap-2 text-center"
            data-ocid="cases.scores"
          >
            {(
              [
                ["证据", item.scores.evidence],
                ["完整", item.scores.completeness],
                ["复用", item.scores.reuse],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-md border px-1 py-1">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-mono text-sm font-semibold tabular-nums">
                  {value.toString()}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="space-y-3 border-t pt-3">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onEdit}
          data-ocid="cases.detail.edit_button"
        >
          编辑案例
        </Button>
        {canReview && <ReviewActions item={item} />}
      </div>
    </div>
  );
}
