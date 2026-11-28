import { CaseStatusBadge, RiskBadge } from "@/components/Badges";
import { Skeleton } from "@/components/ui/skeleton";
import { useCase } from "@/hooks/useKnowledge";
import { formatCount } from "@/lib/format";

/** Compact summary of the case a reply option was generated from. */
export function SourceCaseSummary({
  caseId,
  index,
}: {
  caseId: bigint;
  index: number;
}) {
  const query = useCase(caseId);
  const item = query.data;

  return (
    <div
      data-ocid={`approvals.case_summary.${index}`}
      className="rounded-md border border-border bg-background p-3 text-sm"
    >
      <div className="mb-1.5 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          来源案例 #{formatCount(caseId)}
        </span>
        {item && <CaseStatusBadge status={item.status} />}
        {item && <RiskBadge risk={item.risk} />}
      </div>
      {query.isError ? (
        <p className="text-xs text-destructive">来源案例读取失败</p>
      ) : item === undefined ? (
        <div className="space-y-1.5" aria-busy="true">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ) : item === null ? (
        <p className="text-xs text-muted-foreground">来源案例已不存在</p>
      ) : (
        <dl className="grid gap-1 text-xs sm:grid-cols-[4.5rem_1fr]">
          <dt className="text-muted-foreground">主题</dt>
          <dd className="break-words">{item.topic || "—"}</dd>
          <dt className="text-muted-foreground">客户诉求</dt>
          <dd className="break-words">{item.customerIntent || "—"}</dd>
          <dt className="text-muted-foreground">处理结果</dt>
          <dd className="break-words">{item.outcome || "—"}</dd>
        </dl>
      )}
    </div>
  );
}
