import { Panel } from "@/components/PageHeader";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useCurrentRole } from "@/hooks/useAccess";
import { EXPORT_FORMAT_LABEL, type ExportFormat } from "@/lib/exporters";
import { ShieldAlert } from "lucide-react";
import { useState } from "react";
import { ExportTable } from "./ExportTable";
import type { ExportDataset } from "./datasets";
import type { RunnerProgress } from "./useExportRunner";

interface Pending {
  dataset: ExportDataset;
  format: ExportFormat;
}

export function RawExportPanel({
  datasets,
  active,
  onExport,
}: {
  datasets: ExportDataset[];
  active: RunnerProgress | null;
  onExport: (dataset: ExportDataset, format: ExportFormat) => void;
}) {
  const { isAdmin, isLoading } = useCurrentRole();
  const [pending, setPending] = useState<Pending | null>(null);

  if (isLoading) return null;
  if (!isAdmin) {
    return (
      <Panel title="原始证据导出(受限)">
        <div
          data-ocid="export.raw_locked_state"
          className="flex items-center gap-2 p-4 text-sm text-muted-foreground"
        >
          <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
          原始证据含手机号、群标识与金额,仅管理员可导出。
        </div>
      </Panel>
    );
  }

  return (
    <Panel title="原始证据导出(仅管理员)">
      <div
        role="note"
        className="flex items-start gap-2 border-b bg-muted px-4 py-2.5 text-sm"
      >
        <ShieldAlert
          className="mt-0.5 size-4 shrink-0 text-destructive"
          aria-hidden="true"
        />
        <span>
          以下导出<strong>未脱敏</strong>
          ,包含手机号、群标识与金额。仅用于内部核对证据,
          请勿转发或上传到公共位置。
        </span>
      </div>
      <ExportTable
        datasets={datasets}
        active={active}
        onExport={(dataset, format) => setPending({ dataset, format })}
      />
      <AlertDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
      >
        <AlertDialogContent data-ocid="export.raw_dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>确认导出未脱敏的原始数据?</AlertDialogTitle>
            <AlertDialogDescription>
              「{pending?.dataset.label}」(
              {pending && EXPORT_FORMAT_LABEL[pending.format]})
              包含手机号、群标识与金额等敏感信息,未做脱敏处理。请确认导出目的正当,
              并妥善保管文件,不要发送给无权限的人。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-ocid="export.raw_cancel_button">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              data-ocid="export.raw_confirm_button"
              onClick={() => {
                if (pending) onExport(pending.dataset, pending.format);
                setPending(null);
              }}
            >
              我已知晓,继续导出
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}
