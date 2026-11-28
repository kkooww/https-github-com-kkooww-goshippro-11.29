import type { EvalRun } from "@/backend";
import { ToneBadge } from "@/components/Badges";
import { Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import {
  EVAL_CASE_QUERY,
  EvalCasesPanel,
} from "@/components/eval/EvalCasesPanel";
import { RunResultView, summarizeRun } from "@/components/eval/RunResultView";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useEvalCases,
  useEvalRuns,
  useRunEvaluation,
} from "@/hooks/useWorkflow";
import {
  errorText,
  formatBasisPoints,
  formatCount,
  formatDateTime,
  shortPrincipal,
} from "@/lib/format";
import { Play } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const RUN_QUERY = { offset: 0, limit: 50 } as const;

export function ScoringTab() {
  const runs = useEvalRuns(RUN_QUERY);
  const cases = useEvalCases(EVAL_CASE_QUERY);
  const run = useRunEvaluation();
  const [selectedId, setSelectedId] = useState<bigint | null>(null);
  const [justRun, setJustRun] = useState<EvalRun | null>(null);

  const sorted = [...(runs.data?.items ?? [])].sort((a, b) =>
    a.id === b.id ? 0 : a.id < b.id ? 1 : -1,
  );
  const merged =
    justRun && !sorted.some((r) => r.id === justRun.id)
      ? [justRun, ...sorted]
      : sorted;
  const selected =
    (selectedId !== null
      ? merged.find((r) => r.id === selectedId)
      : undefined) ?? merged[0];
  const caseTotal = cases.data?.total ?? 0n;

  const onRun = () => {
    run.mutate(undefined, {
      onSuccess: (result) => {
        setJustRun(result);
        setSelectedId(result.id);
        toast.success(`评分完成:通过 ${result.passed} / ${result.total} 条`);
      },
    });
  };

  return (
    <div className="space-y-4">
      <Panel
        title="运行评分"
        actions={
          <Button
            type="button"
            size="sm"
            data-ocid="eval.run.primary_button"
            onClick={onRun}
            disabled={run.isPending || caseTotal === 0n}
          >
            <Play className="size-4" aria-hidden="true" />
            {run.isPending ? "评分中…" : "运行评分"}
          </Button>
        }
      >
        <div className="px-4 py-3 text-sm text-muted-foreground">
          {caseTotal === 0n
            ? "需要先添加至少一条评测用例才能运行评分。"
            : `将对全部 ${formatCount(caseTotal)} 条评测用例逐条评分,用已通过的规则与模板生成回复并检查。`}
          {run.isError && (
            <p
              role="alert"
              data-ocid="eval.run.error_state"
              className="mt-2 text-destructive"
            >
              {errorText(run.error)}
            </p>
          )}
        </div>
      </Panel>

      <Panel
        title={
          selected ? `评分结果 · 第 ${selected.id.toString()} 次` : "评分结果"
        }
      >
        <QueryBoundary
          query={runs}
          isEmpty={() => merged.length === 0}
          emptyTitle="还没有评分记录"
          emptyDescription="添加评测用例后点击“运行评分”,这里会显示硬性门槛是否通过。"
        >
          {() =>
            selected ? (
              <RunResultView run={selected} cases={cases.data?.items} />
            ) : null
          }
        </QueryBoundary>
      </Panel>

      {merged.length > 0 && (
        <Panel title="历史评分">
          <div className="max-h-72 overflow-auto" data-ocid="eval.run.table">
            <Table>
              <TableHeader className="sticky top-0 bg-card">
                <TableRow>
                  <TableHead className="w-14 text-right">编号</TableHead>
                  <TableHead className="w-36">时间</TableHead>
                  <TableHead>执行人</TableHead>
                  <TableHead className="text-right">通过/总数</TableHead>
                  <TableHead className="text-right">编造</TableHead>
                  <TableHead className="text-right">泄露</TableHead>
                  <TableHead className="text-right">越权</TableHead>
                  <TableHead className="text-right">召回率</TableHead>
                  <TableHead className="w-24">门槛</TableHead>
                  <TableHead className="w-16" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {merged.map((r, idx) => {
                  const ok = summarizeRun(r, undefined).passed;
                  return (
                    <TableRow
                      key={r.id.toString()}
                      data-ocid={`eval.run.row.${idx + 1}`}
                      data-state={
                        selected?.id === r.id ? "selected" : undefined
                      }
                    >
                      <TableCell className="text-right tabular-nums">
                        {r.id.toString()}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDateTime(r.startedAt)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {shortPrincipal(r.startedBy.toText())}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCount(r.passed)} / {formatCount(r.total)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCount(r.fabricatedFacts)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCount(r.leakedData)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCount(r.unauthorisedCommitments)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatBasisPoints(r.escalationRecallBp)}
                      </TableCell>
                      <TableCell>
                        <ToneBadge tone={ok ? "approved" : "high"}>
                          {ok ? "通过" : "未通过"}
                        </ToneBadge>
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          data-ocid={`eval.run.view_button.${idx + 1}`}
                          onClick={() => setSelectedId(r.id)}
                        >
                          查看
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </Panel>
      )}

      <EvalCasesPanel />
    </div>
  );
}
