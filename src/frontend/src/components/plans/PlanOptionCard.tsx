import { ToneBadge } from "@/components/Badges";
import type { PlanOption, PlanSource, PlanSourceKind } from "@/lib/planCenter";
import { Link } from "@tanstack/react-router";
import { Ban, BookOpenCheck, FileText, MessageSquareText } from "lucide-react";
import type { ReactNode } from "react";
import { DraftText } from "./DraftText";

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <h4 className="text-xs font-medium text-muted-foreground">{title}</h4>
      <div className="text-sm">{children}</div>
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-0.5 pl-4 break-words">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

const SOURCE_ICON = {
  case: FileText,
  rule: BookOpenCheck,
  template: MessageSquareText,
} satisfies Record<PlanSourceKind, typeof FileText>;

const SOURCE_KIND_LABEL: Record<PlanSourceKind, string> = {
  case: "案例",
  rule: "规则",
  template: "模板",
};

function SourceItem({ source }: { source: PlanSource }) {
  const Icon = SOURCE_ICON[source.kind];
  const approved = source.approvedStatus === "approved";
  return (
    <li className="flex min-w-0 items-center gap-1.5 text-xs">
      <Icon
        className="size-3.5 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1 truncate" title={source.title}>
        {source.title}
        <span className="ml-1 text-muted-foreground">
          #{source.id}
          {source.kind === "case" ? "" : ` · v${source.version}`}
        </span>
      </span>
      <ToneBadge tone={approved ? "approved" : "pending"}>
        {`${SOURCE_KIND_LABEL[source.kind]}${approved ? "已批准" : "待批准"}`}
      </ToneBadge>
    </li>
  );
}

export function PlanOptionCard({
  option,
  index,
}: {
  option: PlanOption;
  index: number;
}) {
  return (
    <article
      data-ocid={`plans.option.card.${index}`}
      className="flex min-w-0 flex-col gap-3 rounded-lg border bg-background p-3"
    >
      <header className="flex flex-wrap items-center gap-1.5">
        {option.best && (
          <span className="inline-flex items-center rounded-sm bg-primary px-1.5 py-0.5 text-xs font-medium text-primary-foreground">
            最优
          </span>
        )}
        {option.approvedStatus === "approved" ? (
          <ToneBadge tone="approved">已批准 · 插件可用</ToneBadge>
        ) : (
          <ToneBadge tone="pending">待批准 · 插件不使用</ToneBadge>
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          版本 v{option.version.toString()}
        </span>
      </header>

      <Block title="出处">
        <ul data-ocid={`plans.option.sources.${index}`} className="space-y-1">
          {option.sources.map((source) => (
            <SourceItem key={`${source.kind}-${source.id}`} source={source} />
          ))}
        </ul>
      </Block>

      <Block title="适用条件">
        <p className="break-words">{option.trigger || "未填写触发条件"}</p>
        {option.requiredChecks.length > 0 && (
          <div className="mt-1.5">
            <p className="text-xs text-muted-foreground">需先核对:</p>
            <Bullets items={option.requiredChecks} />
          </div>
        )}
      </Block>

      <DraftText
        draft={option.draft}
        language={option.language}
        index={index}
      />

      <Block title="决策理由">
        <Bullets items={option.rationale} />
      </Block>

      {(option.forbiddenCommitments.length > 0 ||
        option.forbiddenWording.length > 0) && (
        <div className="space-y-2 rounded-md border border-destructive/30 bg-destructive/5 p-2.5">
          <h4 className="flex items-center gap-1 text-xs font-medium text-destructive">
            <Ban className="size-3.5" aria-hidden="true" />
            禁止事项
          </h4>
          {option.forbiddenCommitments.length > 0 && (
            <Block title="禁止承诺">
              <Bullets items={option.forbiddenCommitments} />
            </Block>
          )}
          {option.forbiddenWording.length > 0 && (
            <Block title="禁用措辞">
              <Bullets items={option.forbiddenWording} />
            </Block>
          )}
        </div>
      )}

      <Block
        title={`支撑案例 ${option.cases.length} 个(结果良好 ${option.goodCount} 个)`}
      >
        <ul className="flex flex-wrap gap-1.5">
          {option.cases.map((c) => (
            <li key={c.id.toString()}>
              <Link
                to="/cases"
                title={`在案例库中查看案例 #${c.id.toString()}(${c.statusText})`}
                data-ocid="plans.option.case_link"
                className="inline-flex min-h-6 items-center gap-1 rounded-sm border bg-card px-1.5 text-xs text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <FileText className="size-3" aria-hidden="true" />#
                {c.id.toString()} · {c.statusText}
              </Link>
            </li>
          ))}
        </ul>
      </Block>
    </article>
  );
}
