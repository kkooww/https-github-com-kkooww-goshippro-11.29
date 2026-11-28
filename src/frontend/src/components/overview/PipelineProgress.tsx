import { PipelineStage, type PipelineStatus } from "@/backend";
import { ToneBadge } from "@/components/Badges";
import { Panel } from "@/components/PageHeader";
import { ErrorState, LoadingState } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import {
  PIPELINE_STAGE_LABEL,
  usePipelineDriverState,
  usePipelineKick,
  usePipelineStatus,
} from "@/hooks/usePipeline";
import { formatCount, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AlertTriangle, CheckCircle2, Loader2, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

interface TotalItem {
  key: string;
  label: string;
  value: bigint;
}

function totalsOf(status: PipelineStatus): TotalItem[] {
  const t = status.totals;
  return [
    { key: "cases", label: "案例", value: t.cases },
    { key: "rules", label: "规则", value: t.rules },
    { key: "templates", label: "回复模板", value: t.templates },
    { key: "replyOptions", label: "回复选项", value: t.replyOptions },
    { key: "groupMappings", label: "群映射", value: t.groupMappings },
  ];
}

function StageBadge({ status }: { status: PipelineStatus }) {
  if (status.done) return <ToneBadge tone="approved">全部完成</ToneBadge>;
  if (status.failedBatch) return <ToneBadge tone="high">批次失败</ToneBadge>;
  return <ToneBadge tone="pending">处理中</ToneBadge>;
}

export function PipelineProgress() {
  const query = usePipelineStatus();
  const driver = usePipelineDriverState();
  const kick = usePipelineKick();
  const status = query.data;
  const running = driver.phase === "running";

  const retry = () => {
    void kick("retry");
  };

  let body: ReactNode;
  if (query.isError) {
    body = (
      <ErrorState
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  } else if (!status) {
    body = <LoadingState rows={4} label="正在读取自动处理进度" />;
  } else {
    const failed = status.failedBatch;
    const stages = status.stages.filter((s) => s.stage !== PipelineStage.done);
    body = (
      <div className="space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="flex items-center gap-1.5 font-medium">
            {status.done ? (
              <CheckCircle2
                className="size-4 text-primary"
                aria-hidden="true"
              />
            ) : running ? (
              <Loader2
                className="size-4 animate-spin text-primary"
                aria-hidden="true"
              />
            ) : null}
            当前阶段:{PIPELINE_STAGE_LABEL[status.stage]}
          </span>
          <span className="text-muted-foreground tabular-nums">
            已处理事件 {formatCount(status.processedEventCount)}
          </span>
          <span className="text-muted-foreground">
            更新于 {formatDateTime(status.updatedAt)}
          </span>
        </div>

        {failed && (
          <div
            role="alert"
            data-ocid="overview.pipeline.error_state"
            className="flex flex-col gap-3 rounded-md border border-destructive/40 bg-destructive/10 p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 gap-2 text-sm">
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-destructive"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-medium text-destructive">
                  「{PIPELINE_STAGE_LABEL[failed.stage]}」批次失败(已尝试{" "}
                  {formatCount(failed.attempts)} 次)
                </p>
                <p className="break-words text-muted-foreground">
                  {failed.reasonZh}
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              data-ocid="overview.pipeline.retry_button"
              disabled={running}
              onClick={retry}
              className="shrink-0"
            >
              {running ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw aria-hidden="true" />
              )}
              {running ? "重试中…" : "重试"}
            </Button>
          </div>
        )}

        <table data-ocid="overview.pipeline.table" className="w-full text-sm">
          <caption className="sr-only">各阶段处理进度</caption>
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="py-1.5 text-left font-medium">
                阶段
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                已完成
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                剩余
              </th>
              <th scope="col" className="py-1.5 text-right font-medium">
                本阶段生成
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {stages.map((s, index) => {
              const current = !status.done && s.stage === status.stage;
              return (
                <tr
                  key={s.stage}
                  data-ocid={`overview.pipeline.row.${index + 1}`}
                  className={cn(current && "bg-muted/60")}
                >
                  <th scope="row" className="py-2 text-left font-normal">
                    <span className="flex items-center gap-1.5">
                      {s.finished ? (
                        <CheckCircle2
                          className="size-3.5 text-primary"
                          aria-label="已完成"
                        />
                      ) : (
                        <span
                          className={cn(
                            "size-2 rounded-full",
                            current ? "bg-primary" : "bg-border",
                          )}
                          aria-hidden="true"
                        />
                      )}
                      {PIPELINE_STAGE_LABEL[s.stage]}
                      {current && (
                        <span className="text-xs text-primary">(进行中)</span>
                      )}
                    </span>
                  </th>
                  <td className="py-2 text-right font-mono tabular-nums">
                    {formatCount(s.processed)}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums">
                    {formatCount(s.remaining)}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums">
                    {formatCount(s.generated)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <dl
          data-ocid="overview.pipeline.totals"
          className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
        >
          {totalsOf(status).map((item) => (
            <div key={item.key} className="rounded-md bg-muted px-3 py-2">
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className="font-mono text-lg font-semibold tabular-nums">
                {formatCount(item.value)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    );
  }

  return (
    <Panel
      title="自动处理进度"
      actions={status ? <StageBadge status={status} /> : undefined}
      className="overflow-hidden"
    >
      <div data-ocid="overview.pipeline.panel">{body}</div>
    </Panel>
  );
}
