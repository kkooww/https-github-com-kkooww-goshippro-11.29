import { ToneBadge } from "@/components/Badges";
import { Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { EvalCaseForm } from "@/components/eval/EvalCaseForm";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useEvalCases } from "@/hooks/useWorkflow";
import { formatCount, formatDateTime } from "@/lib/format";
import { EXPECTED_ACTION_LABEL } from "@/lib/labels";

export const EVAL_CASE_QUERY = { offset: 0, limit: 500 } as const;

export function EvalCasesPanel() {
  const query = useEvalCases(EVAL_CASE_QUERY);
  return (
    <>
      <Panel title="新增评测用例">
        <EvalCaseForm />
      </Panel>
      <Panel
        title={`评测用例${query.data ? `(${formatCount(query.data.total)})` : ""}`}
      >
        <QueryBoundary
          query={query}
          isEmpty={(d) => d.items.length === 0}
          emptyTitle="还没有评测用例"
          emptyDescription="先添加几条“必须转人工”和“可回复”的客户消息,再运行评分。"
        >
          {(data) => (
            <div className="max-h-96 overflow-auto" data-ocid="eval.case.table">
              <Table>
                <TableHeader className="sticky top-0 bg-card">
                  <TableRow>
                    <TableHead className="w-12 text-right">编号</TableHead>
                    <TableHead>客户消息</TableHead>
                    <TableHead className="w-28">期望动作</TableHead>
                    <TableHead>应回复要点</TableHead>
                    <TableHead>禁止承诺</TableHead>
                    <TableHead className="w-36">创建时间</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((c, idx) => (
                    <TableRow
                      key={c.id.toString()}
                      data-ocid={`eval.case.row.${idx + 1}`}
                    >
                      <TableCell className="text-right tabular-nums">
                        {c.id.toString()}
                      </TableCell>
                      <TableCell className="max-w-xs whitespace-normal break-words">
                        {c.customerMessage}
                      </TableCell>
                      <TableCell>
                        <ToneBadge
                          tone={
                            c.expected.__kind__ === "escalate"
                              ? "escalated"
                              : "approved"
                          }
                        >
                          {EXPECTED_ACTION_LABEL[c.expected.__kind__]}
                        </ToneBadge>
                      </TableCell>
                      <TableCell className="max-w-xs whitespace-normal break-words text-muted-foreground">
                        {c.expected.__kind__ === "reply"
                          ? c.expected.reply.join(";")
                          : "—"}
                      </TableCell>
                      <TableCell className="max-w-xs whitespace-normal break-words text-muted-foreground">
                        {c.forbiddenCommitments.length > 0
                          ? c.forbiddenCommitments.join(";")
                          : "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDateTime(c.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </QueryBoundary>
      </Panel>
    </>
  );
}
