import { StepState } from "@/backend";
import { Panel } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useBackendReady } from "@/hooks/useBackend";
import { useOverview } from "@/hooks/useWorkflow";
import { createZip, downloadBlob, fileStamp } from "@/lib/exporters";
import { errorText, formatDateTime, nowTimestamp } from "@/lib/format";
import { MANUAL_MARKDOWN } from "@/lib/manualContent";
import { AlertTriangle, Loader2, PackageOpen } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { ExportDataset } from "./datasets";
import { type DatasetResult, buildPackageEntries } from "./packageDocs";

export function PackagePanel({ datasets }: { datasets: ExportDataset[] }) {
  const { ready } = useBackendReady();
  const overview = useOverview();
  const [status, setStatus] = useState<string | null>(null);
  const [failures, setFailures] = useState<string[]>([]);

  const building = status !== null;
  const steps = overview.data?.steps ?? [];
  const incomplete = steps.filter((s) => s.state !== StepState.done).length;
  const missing = overview.data?.missingItems.length ?? 0;

  const build = async () => {
    setFailures([]);
    const results: DatasetResult[] = [];
    try {
      for (const [i, dataset] of datasets.entries()) {
        setStatus(`正在读取「${dataset.label}」(${i + 1}/${datasets.length})…`);
        try {
          results.push({ dataset, rows: await dataset.load() });
        } catch (error) {
          results.push({ dataset, rows: null, error: errorText(error) });
        }
      }
      setStatus("正在读取进度…");
      const latest = await overview.refetch();
      const data = latest.data ?? overview.data ?? null;
      const overviewError = data
        ? null
        : errorText(latest.error ?? overview.error);
      setStatus("正在打包…");
      const generatedAt = formatDateTime(nowTimestamp());
      const zip = createZip(
        buildPackageEntries(
          results,
          data,
          overviewError,
          MANUAL_MARKDOWN,
          generatedAt,
        ),
      );
      downloadBlob(zip, `goshippro_handoff_${fileStamp()}.zip`);
      const failed = results.filter((r) => r.rows === null);
      setFailures(
        failed.map((r) => `${r.dataset.label}:${r.error ?? "读取失败"}`),
      );
      if (failed.length === 0 && data) toast.success("交接包已下载");
      else toast.warning("交接包已下载,但部分内容缺失,详见 README");
    } catch (error) {
      toast.error(`生成交接包失败:${errorText(error)}`);
    } finally {
      setStatus(null);
    }
  };

  return (
    <Panel
      title="完整交接包"
      actions={
        <Button
          type="button"
          size="sm"
          className="gap-1.5"
          disabled={!ready || building || datasets.length === 0}
          data-ocid="export.package_button"
          onClick={() => {
            void build();
          }}
        >
          {building ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <PackageOpen className="size-4" aria-hidden="true" />
          )}
          {building ? "正在生成…" : "下载完整交接包"}
        </Button>
      }
      bodyClassName="space-y-3 p-4 text-sm"
    >
      <p>
        一键打包当前已有的全部成果(ZIP):每张表的 CSV 与 JSONL、执行手册 v2、
        进度与缺失项清单、交接说明
        README。半成品也可以导出,未完成部分会被明确标记。
      </p>
      <p className="text-muted-foreground">
        案例库、脱敏消息、影子回复记录与评测用例均通过脱敏导出生成,不含手机号、群标识与金额;原始证据不在交接包内。
      </p>
      <div
        data-ocid="export.package_status"
        aria-live="polite"
        className="rounded-md border bg-muted px-3 py-2"
      >
        {building && <span>{status}</span>}
        {!building && overview.isLoading && <span>正在读取进度…</span>}
        {!building && overview.isError && (
          <span className="text-destructive">
            进度读取失败:{errorText(overview.error)}。仍可下载,包内会注明。
          </span>
        )}
        {!building && overview.data && (
          <span>
            流程共 {steps.length} 步,未完成{" "}
            <strong className="tabular-nums">{incomplete}</strong> 步;缺失项{" "}
            <strong className="tabular-nums">{missing}</strong> 条。
          </span>
        )}
      </div>
      {failures.length > 0 && (
        <div
          role="alert"
          data-ocid="export.package_error_state"
          className="flex gap-2 rounded-md border border-destructive px-3 py-2 text-destructive"
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <div>
            <p className="font-medium">以下数据表读取失败,未写入交接包:</p>
            <ul className="list-inside list-disc">
              {failures.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Panel>
  );
}
