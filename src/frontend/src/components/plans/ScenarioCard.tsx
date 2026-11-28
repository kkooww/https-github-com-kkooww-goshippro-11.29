import { ToneBadge } from "@/components/Badges";
import {
  DEFAULT_ESCALATE_TARGET,
  type MustTransfer,
  type Scenario,
} from "@/lib/planCenter";
import { UserRoundCog } from "lucide-react";
import { PlanOptionCard } from "./PlanOptionCard";

function TransferNotice({
  transfer,
  target,
  index,
}: {
  transfer: MustTransfer;
  target: string;
  index: number;
}) {
  return (
    <div
      data-ocid={`plans.transfer.panel.${index}`}
      role="alert"
      className="flex gap-3 rounded-md border-2 border-destructive/50 bg-destructive/5 p-4"
    >
      <UserRoundCog
        className="mt-0.5 size-6 shrink-0 text-destructive"
        aria-hidden="true"
      />
      <div className="min-w-0 space-y-2 text-sm">
        <p className="font-display text-lg font-semibold leading-tight text-destructive">
          须转人工
          <span className="ml-2 text-sm font-medium">· {transfer.label}</span>
        </p>
        <p className="break-words">
          <span className="text-muted-foreground">原因:</span>
          {transfer.reasonZh}
        </p>
        <p>
          <span className="text-muted-foreground">转交对象:</span>
          <span className="font-medium">{target}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          不提供回复草稿,也不会向客户发送任何内容。
        </p>
      </div>
    </div>
  );
}

export function ScenarioCard({
  scenario,
  index,
}: {
  scenario: Scenario;
  index: number;
}) {
  const { escalation, options, mustTransfer, evidenceSufficient } = scenario;
  return (
    <section
      data-ocid={`plans.scenario.card.${index}`}
      className="rounded-lg border bg-card shadow-subtle"
    >
      <header className="flex flex-wrap items-center gap-2 border-b px-4 py-2.5">
        <h2 className="min-w-0 break-words font-display text-base font-semibold">
          {scenario.topic}
        </h2>
        <span className="rounded-sm bg-secondary px-1.5 py-0.5 text-xs text-secondary-foreground">
          {scenario.scope}
        </span>
        {mustTransfer && <ToneBadge tone="escalated">须转人工</ToneBadge>}
        <span
          data-ocid={`plans.evidence.badge.${index}`}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground"
        >
          依据是否足够:
          {evidenceSufficient ? (
            <ToneBadge tone="approved">依据充足</ToneBadge>
          ) : (
            <ToneBadge tone="expired">依据不足</ToneBadge>
          )}
        </span>
        <span className="ml-auto text-xs text-muted-foreground">
          {mustTransfer
            ? `已通过案例 ${scenario.caseCount} 个`
            : `${options.length} 个方案`}
        </span>
      </header>

      <div className="p-4">
        {mustTransfer ? (
          <TransferNotice
            transfer={mustTransfer}
            target={escalation?.target ?? DEFAULT_ESCALATE_TARGET}
            index={index}
          />
        ) : (
          <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {options.map((option, i) => (
              <PlanOptionCard
                key={option.key}
                option={option}
                index={index * 10 + i + 1}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
