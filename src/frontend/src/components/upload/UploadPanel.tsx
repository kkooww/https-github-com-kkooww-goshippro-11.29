import { Panel } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useSummaryStatus } from "@/hooks/useUpload";
import { formatCount } from "@/lib/format";
import { Loader2, Upload, Workflow } from "lucide-react";
import { useId } from "react";
import { UploadDropzone } from "./UploadDropzone";
import { UploadQueueTable } from "./UploadQueueTable";
import { OVERLAP_HOURS } from "./tab-signatures";
import { useUploadQueue } from "./useUploadRunner";

/** Administrator-only: drop CSV files, confirm what was detected, then send them in chunks. */
export function UploadPanel() {
  const queue = useUploadQueue();
  const summaryStatus = useSummaryStatus();
  const switchId = useId();
  const hasItems = queue.items.length > 0;
  const parsing = queue.items.some((item) => item.analysis === undefined);
  const blocked = queue.items.filter(
    (item) => item.analysis?.kind === "blocked",
  ).length;

  const { summary } = queue;
  const summaryRunning = summary.phase === "running";
  const status = summaryStatus.data;
  let summaryLine = "正在读取群组汇总状态…";
  if (summaryRunning) {
    summaryLine = `正在汇总群组归属…第 ${summary.round} 轮 · 已追踪 ${formatCount(summary.groupsTracked)} 个群组`;
  } else if (summary.phase === "error") {
    summaryLine = `${summary.error ?? "群组汇总失败"}。点击右侧按钮重新运行。`;
  } else if (summary.phase === "done") {
    summaryLine = `群组汇总已完成:追踪 ${formatCount(summary.groupsTracked)} 个群组,新增异常 ${formatCount(summary.exceptionsAdded)} 条。`;
  } else if (status) {
    summaryLine = status.backfillDone
      ? `群组汇总状态:已完成,追踪 ${formatCount(status.groupsTracked)} 个群组。全部文件上传完成后会自动运行一次。`
      : `群组汇总尚未完成:还有 ${formatCount(status.legacyMessagesRemaining)} 条消息待汇总。全部文件上传后会自动运行,也可手动运行。`;
  }

  return (
    <Panel
      title="上传 CSV"
      bodyClassName="space-y-3 p-4"
      actions={
        <div className="flex items-center gap-2">
          <Switch
            id={switchId}
            checked={queue.reupload}
            disabled={queue.running}
            onCheckedChange={queue.setReupload}
            data-ocid="upload.reupload_switch"
          />
          <label htmlFor={switchId} className="text-sm">
            重新上传(增量,重叠 {OVERLAP_HOURS} 小时)
          </label>
        </div>
      }
    >
      <p className="text-xs text-muted-foreground">
        {queue.reupload
          ? `只发送比库内最新时间早不超过 ${OVERLAP_HOURS} 小时之后的行;重复行由后端按内容去重,不会产生重复数据。`
          : "全量上传:发送全部数据行;重复上传同一文件时,相同的行会被识别为重复,不会新增。"}
      </p>
      <UploadDropzone disabled={queue.running} onFiles={queue.addFiles} />
      {hasItems && (
        <>
          <UploadQueueTable
            items={queue.items}
            progress={queue.progress}
            previews={queue.previews}
            existing={queue.existing}
            duplicateIds={queue.duplicateIds}
            running={queue.running}
            onRemove={queue.removeItem}
            onReset={queue.resetItem}
            onResume={() => {
              void queue.start();
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {parsing
                ? "正在解析文件…"
                : `共 ${queue.items.length} 个文件,待发送 ${queue.sendable} 个${
                    blocked > 0 ? `,${blocked} 个因缺失项已停止` : ""
                  }。请核对页签、表头行和行数后再确认。`}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={queue.running}
                data-ocid="upload.clear_button"
                onClick={queue.clear}
              >
                清空列表
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={queue.running || parsing || queue.sendable === 0}
                data-ocid="upload.submit_button"
                onClick={() => {
                  void queue.start();
                }}
              >
                <Upload className="size-4" aria-hidden="true" />
                {queue.running
                  ? "上传中…请勿关闭页面"
                  : `确认并上传 ${queue.sendable} 个页签`}
              </Button>
            </div>
          </div>
        </>
      )}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2"
        data-ocid="upload.summary_panel"
      >
        <p
          className="min-w-0 text-xs text-foreground"
          aria-live="polite"
          data-ocid="upload.summary_status"
        >
          {summaryLine}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={queue.running || summaryRunning}
          data-ocid="upload.summary_button"
          onClick={() => {
            void queue.runSummary();
          }}
        >
          {summaryRunning ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Workflow className="size-4" aria-hidden="true" />
          )}
          运行群组汇总
        </Button>
      </div>
    </Panel>
  );
}
