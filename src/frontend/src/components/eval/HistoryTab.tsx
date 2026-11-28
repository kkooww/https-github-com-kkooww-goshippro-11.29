import { RevisionAction } from "@/backend";
import { ToneBadge } from "@/components/Badges";
import { Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { Pager } from "@/components/eval/Pager";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useRevisions } from "@/hooks/useWorkflow";
import { formatDateTime, shortPrincipal } from "@/lib/format";
import { REVISION_ACTION_LABEL, REVISION_TARGET_LABEL } from "@/lib/labels";
import { useState } from "react";

const PAGE_SIZE = 20;

function actionTone(action: RevisionAction) {
  switch (action) {
    case RevisionAction.approved:
      return "approved" as const;
    case RevisionAction.rejected:
    case RevisionAction.expired:
      return "high" as const;
    case RevisionAction.rolledBack:
    case RevisionAction.paused:
    case RevisionAction.sentBack:
      return "mid" as const;
    default:
      return "pending" as const;
  }
}

export function HistoryTab() {
  const [offset, setOffset] = useState(0);
  const query = useRevisions({ offset, limit: PAGE_SIZE });
  return (
    <Panel title="变更历史">
      <QueryBoundary
        query={query}
        isEmpty={(d) => d.total === 0n}
        emptyTitle="暂无变更记录"
        emptyDescription="案例、规则、模板的创建、审核、暂停、过期和回滚都会记录在这里。"
      >
        {(data) => (
          <>
            <div className="overflow-auto" data-ocid="eval.history.table">
              <Table>
                <TableHeader className="sticky top-0 bg-card">
                  <TableRow>
                    <TableHead className="w-36">时间</TableHead>
                    <TableHead>操作人</TableHead>
                    <TableHead className="w-20">对象</TableHead>
                    <TableHead className="w-16 text-right">编号</TableHead>
                    <TableHead className="w-20">动作</TableHead>
                    <TableHead>内容</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((r, idx) => (
                    <TableRow
                      key={r.id.toString()}
                      data-ocid={`eval.history.row.${idx + 1}`}
                    >
                      <TableCell className="whitespace-nowrap">
                        {formatDateTime(r.at)}
                      </TableCell>
                      <TableCell
                        className="font-mono text-xs"
                        title={r.by.toText()}
                      >
                        {shortPrincipal(r.by.toText())}
                      </TableCell>
                      <TableCell>{REVISION_TARGET_LABEL[r.target]}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {r.targetId.toString()}
                      </TableCell>
                      <TableCell>
                        <ToneBadge tone={actionTone(r.action)}>
                          {REVISION_ACTION_LABEL[r.action]}
                        </ToneBadge>
                      </TableCell>
                      <TableCell className="max-w-md whitespace-normal break-words">
                        {r.summary}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Pager
              ocid="eval.history"
              offset={offset}
              limit={PAGE_SIZE}
              total={Number(data.total)}
              onChange={setOffset}
            />
          </>
        )}
      </QueryBoundary>
    </Panel>
  );
}
