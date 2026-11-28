import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { formatCount } from "@/lib/format";
import { AlertTriangle, RotateCcw, X } from "lucide-react";
import { Fragment } from "react";
import type {
  ExistingState,
  UploadItem,
  UploadPlan,
  UploadProgress,
} from "./useUploadRunner";

const TH =
  "sticky top-0 z-10 whitespace-nowrap border-b bg-muted px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const TD = "border-b px-3 py-2 align-top text-sm";

function StatusCell({
  item,
  progress,
  existing,
  duplicate,
  running,
  onResume,
}: {
  item: UploadItem;
  progress?: UploadProgress;
  existing?: ExistingState;
  duplicate: boolean;
  running: boolean;
  onResume: () => void;
}) {
  if (!item.analysis) {
    return <span className="text-muted-foreground">解析中…</span>;
  }
  if (item.analysis.kind === "blocked") {
    return <span className="font-medium text-destructive">已停止</span>;
  }
  if (duplicate) {
    return (
      <span className="text-muted-foreground">同一页签已有其他文件,不发送</span>
    );
  }
  if (!progress || progress.phase === "idle") {
    if (existing?.kind === "complete") {
      return (
        <span className="text-xs text-foreground">
          库内已完成,默认不重复上传(开启「重新上传」可增量补传)
        </span>
      );
    }
    if (existing?.kind === "partial") {
      return (
        <span className="text-xs text-foreground">
          库内已有未完成上传:已确认 {formatCount(existing.rowsConfirmed)} 行(
          {formatCount(existing.chunksConfirmed)} 批),上传时将从断点续传
        </span>
      );
    }
    return <span className="text-muted-foreground">待确认</span>;
  }
  const finishing = progress.phase === "finishing";
  const percent =
    progress.chunksTotal === 0
      ? 100
      : Math.round((progress.chunksDone / progress.chunksTotal) * 100);
  return (
    <div className="min-w-44 space-y-1">
      <Progress
        value={progress.phase === "done" || finishing ? 100 : percent}
        className="h-1.5"
        aria-label={`${item.fileName} 上传进度`}
      />
      {finishing ? (
        <p className="text-xs font-medium text-foreground" aria-live="polite">
          收尾中…全部 {progress.chunksTotal} 批已发送,等待后端确认
        </p>
      ) : progress.phase === "done" ? (
        <p className="text-xs text-foreground">
          已完成:新增 {formatCount(progress.added)} 行 · 重复{" "}
          {formatCount(progress.duplicates)} 行
          {progress.messagesAdded > 0 &&
            ` · 消息 ${formatCount(progress.messagesAdded)} 条`}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          第 {progress.chunksDone}/{progress.chunksTotal} 批 · {percent}%
          {progress.resumed && " · 已从库内断点续传"}
        </p>
      )}
      {progress.phase === "error" && (
        <div role="alert" className="space-y-1">
          <p className="break-words text-xs text-destructive">
            中断:{progress.error}
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7"
            disabled={running}
            data-ocid="upload.resume_button"
            onClick={onResume}
          >
            {progress.failedStage === "finish"
              ? "重试收尾"
              : `从第 ${progress.chunksDone + 1} 批继续`}
          </Button>
        </div>
      )}
    </div>
  );
}

export function UploadQueueTable({
  items,
  progress,
  previews,
  existing,
  duplicateIds,
  running,
  onRemove,
  onReset,
  onResume,
}: {
  items: UploadItem[];
  progress: Record<string, UploadProgress>;
  previews: Map<string, UploadPlan>;
  existing: Map<string, ExistingState>;
  duplicateIds: Set<string>;
  running: boolean;
  onRemove: (id: string) => void;
  onReset: (id: string) => void;
  onResume: () => void;
}) {
  return (
    <div className="max-h-[28rem] overflow-auto rounded-md border">
      <table className="w-full min-w-[56rem] border-separate border-spacing-0">
        <thead>
          <tr>
            <th className={TH}>文件</th>
            <th className={TH}>识别页签</th>
            <th className={`${TH} text-right`}>表头行</th>
            <th className={TH}>列名</th>
            <th className={`${TH} text-right`}>数据行</th>
            <th className={`${TH} text-right`}>将发送</th>
            <th className={TH}>状态</th>
            <th className={TH}>
              <span className="sr-only">操作</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => {
            const analysis = item.analysis;
            const recognized =
              analysis?.kind === "recognized" ? analysis : null;
            const plan = previews.get(item.id);
            const itemProgress = progress[item.id];
            const phase = itemProgress?.phase;
            return (
              <Fragment key={item.id}>
                <tr data-ocid={`upload.item.${index + 1}`}>
                  <td className={`${TD} max-w-56 break-all`}>
                    {item.fileName}
                  </td>
                  <td className={`${TD} whitespace-nowrap font-medium`}>
                    {recognized ? recognized.signature.tab : "—"}
                  </td>
                  <td className={`${TD} text-right tabular-nums`}>
                    {recognized ? `第 ${recognized.headerRow} 行` : "—"}
                  </td>
                  <td className={`${TD} max-w-64`}>
                    {recognized ? (
                      <details>
                        <summary className="cursor-pointer text-xs text-muted-foreground">
                          共 {recognized.columns.length} 列
                        </summary>
                        <p className="mt-1 break-words text-xs">
                          {recognized.columns.join(" · ")}
                        </p>
                      </details>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={`${TD} text-right tabular-nums`}>
                    {recognized ? formatCount(recognized.dataRows.length) : "—"}
                  </td>
                  <td className={`${TD} text-right tabular-nums`}>
                    {plan ? (
                      <>
                        {formatCount(plan.rowsPlanned)}
                        {plan.rowsSkipped > 0 && (
                          <span className="block text-xs text-muted-foreground">
                            窗口外跳过 {formatCount(plan.rowsSkipped)}
                          </span>
                        )}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={TD}>
                    <StatusCell
                      item={item}
                      progress={itemProgress}
                      existing={existing.get(item.id)}
                      duplicate={duplicateIds.has(item.id)}
                      running={running}
                      onResume={onResume}
                    />
                  </td>
                  <td className={`${TD} whitespace-nowrap text-right`}>
                    {phase === "done" && (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        aria-label={`再次上传 ${item.fileName}`}
                        data-ocid={`upload.reupload_button.${index + 1}`}
                        disabled={running}
                        onClick={() => onReset(item.id)}
                      >
                        <RotateCcw className="size-4" aria-hidden="true" />
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8"
                      aria-label={`移除 ${item.fileName}`}
                      data-ocid={`upload.delete_button.${index + 1}`}
                      disabled={
                        running || phase === "running" || phase === "finishing"
                      }
                      onClick={() => onRemove(item.id)}
                    >
                      <X className="size-4" aria-hidden="true" />
                    </Button>
                  </td>
                </tr>
                {analysis?.kind === "blocked" && (
                  <tr data-ocid={`upload.missing_item.${index + 1}`}>
                    <td
                      colSpan={8}
                      className="border-b bg-destructive/10 px-3 py-2"
                    >
                      <p
                        role="alert"
                        className="flex items-start gap-2 text-sm text-destructive"
                      >
                        <AlertTriangle
                          className="mt-0.5 size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>缺失项:{analysis.message}</span>
                      </p>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
