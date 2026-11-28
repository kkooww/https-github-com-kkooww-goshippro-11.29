import type { Case } from "@/backend";
import {
  CaseStatusBadge,
  ReviewStateBadge,
  RiskBadge,
  ToneBadge,
  riskRailClass,
} from "@/components/Badges";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ShieldAlert } from "lucide-react";

export function PrivacyBadge({ flags }: { flags: string[] }) {
  if (flags.length === 0) return null;
  return <ToneBadge tone="escalated">{`隐私标记 ${flags.length}`}</ToneBadge>;
}

export function CaseTable({
  cases,
  onOpen,
  onEdit,
}: {
  cases: Case[];
  onOpen: (c: Case) => void;
  onEdit: (c: Case) => void;
}) {
  return (
    <div className="max-h-[32rem] overflow-auto">
      <table
        className="table-dense w-full min-w-[56rem]"
        data-ocid="cases.table"
      >
        <thead className="sticky top-0 z-10">
          <tr>
            <th scope="col">编号</th>
            <th scope="col">主题 / 诉求</th>
            <th scope="col">客户 / 范围</th>
            <th scope="col">状态</th>
            <th scope="col">风险</th>
            <th scope="col">审核</th>
            <th scope="col" className="text-right">
              证据/完整/复用
            </th>
            <th scope="col">开始时间</th>
            <th scope="col">
              <span className="sr-only">操作</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {cases.map((c, i) => (
            <tr key={c.id.toString()} data-ocid={`cases.row.${i + 1}`}>
              <td
                className={cn(
                  "font-mono text-xs tabular-nums",
                  riskRailClass(c.risk),
                )}
              >
                #{c.id.toString()}
              </td>
              <td className="max-w-72">
                <button
                  type="button"
                  onClick={() => onOpen(c)}
                  data-ocid={`cases.open_button.${i + 1}`}
                  className="block w-full min-w-0 text-left font-medium hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="block truncate">{c.topic}</span>
                </button>
                <span className="block truncate text-xs text-muted-foreground">
                  {c.customerIntent || "—"}
                </span>
              </td>
              <td className="max-w-44">
                <span className="block truncate">{c.customerKey || "—"}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {c.customerScope}
                </span>
              </td>
              <td>
                <CaseStatusBadge status={c.status} />
              </td>
              <td>
                <RiskBadge risk={c.risk} />
              </td>
              <td>
                <div className="flex flex-wrap items-center gap-1">
                  <ReviewStateBadge state={c.reviewState} />
                  {c.privacyFlags.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-destructive">
                      <ShieldAlert className="size-3.5" aria-hidden="true" />
                      <PrivacyBadge flags={c.privacyFlags} />
                    </span>
                  )}
                </div>
              </td>
              <td className="text-right font-mono text-xs tabular-nums">
                {c.scores.evidence.toString()} /{" "}
                {c.scores.completeness.toString()} / {c.scores.reuse.toString()}
              </td>
              <td className="whitespace-nowrap text-xs tabular-nums">
                {formatDateTime(c.startTime)}
              </td>
              <td className="whitespace-nowrap text-right">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onEdit(c)}
                  data-ocid={`cases.edit_button.${i + 1}`}
                  aria-label={`编辑案例 #${c.id.toString()}`}
                >
                  编辑
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
