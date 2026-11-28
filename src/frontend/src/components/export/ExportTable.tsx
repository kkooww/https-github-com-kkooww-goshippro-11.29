import { ErrorState } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useBackendReady } from "@/hooks/useBackend";
import { EXPORT_FORMAT_LABEL, type ExportFormat } from "@/lib/exporters";
import { formatCount } from "@/lib/format";
import { COMMON_LABEL } from "@/lib/labels";
import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, RotateCw } from "lucide-react";
import type { ExportDataset } from "./datasets";
import type { RunnerProgress } from "./useExportRunner";

const FORMATS: ExportFormat[] = ["csv", "jsonl"];

function CountCell({
  count,
}: {
  count: {
    data: number | undefined;
    isLoading: boolean;
    isError: boolean;
    refetch: () => unknown;
  };
}) {
  if (count.isLoading) return <Skeleton className="ml-auto h-4 w-10" />;
  if (count.isError) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-6 gap-1 px-1.5 text-destructive"
        data-ocid="export.count_retry_button"
        onClick={() => {
          void count.refetch();
        }}
      >
        <RotateCw className="size-3" aria-hidden="true" />
        读取失败,重试
      </Button>
    );
  }
  if (count.data === undefined) return <span>—</span>;
  if (count.data === 0) {
    return <span className="text-muted-foreground">0 · 暂无数据</span>;
  }
  return <span className="tabular-nums">{formatCount(count.data)}</span>;
}

function ExportRow({
  dataset,
  index,
  active,
  disabled,
  onExport,
}: {
  dataset: ExportDataset;
  index: number;
  active: RunnerProgress | null;
  disabled: boolean;
  onExport: (dataset: ExportDataset, format: ExportFormat) => void;
}) {
  const { ready } = useBackendReady();
  const count = useQuery({
    queryKey: ["exportCount", dataset.key],
    queryFn: dataset.count,
    enabled: ready,
  });
  const isActiveRow = active?.key === dataset.key;
  const empty = count.data === 0;

  return (
    <TableRow data-ocid={`export.row.${index}`}>
      <TableCell className="py-2 align-top">
        <div className="font-medium">{dataset.label}</div>
        <div className="text-xs text-muted-foreground">
          {dataset.description}
        </div>
      </TableCell>
      <TableCell className="py-2 text-right align-top">
        <CountCell count={count} />
      </TableCell>
      <TableCell className="py-2 align-top">
        <div className="flex justify-end gap-1.5">
          {FORMATS.map((format) => {
            const running = isActiveRow && active?.format === format;
            return (
              <Button
                key={format}
                type="button"
                variant="outline"
                size="sm"
                className="h-7 gap-1 px-2"
                disabled={disabled || empty || !ready || count.isError}
                data-ocid={`export.${format}_button.${index}`}
                title={empty ? "暂无数据可导出" : undefined}
                onClick={() => onExport(dataset, format)}
              >
                {running ? (
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Download className="size-3.5" aria-hidden="true" />
                )}
                {running && active.total > 0
                  ? `${formatCount(active.loaded)}/${formatCount(active.total)}`
                  : EXPORT_FORMAT_LABEL[format]}
              </Button>
            );
          })}
        </div>
      </TableCell>
    </TableRow>
  );
}

export function ExportTable({
  datasets,
  active,
  onExport,
}: {
  datasets: ExportDataset[];
  active: RunnerProgress | null;
  onExport: (dataset: ExportDataset, format: ExportFormat) => void;
}) {
  const { ready } = useBackendReady();
  if (!ready) {
    return (
      <div data-ocid="export.loading_state" className="space-y-2 p-4">
        <span className="sr-only">{COMMON_LABEL.loading}</span>
        {["a", "b", "c", "d"].map((id) => (
          <Skeleton key={id} className="h-9 w-full" />
        ))}
      </div>
    );
  }
  if (datasets.length === 0) return <ErrorState error="没有可导出的数据表" />;
  return (
    <Table data-ocid="export.table">
      <TableHeader className="sticky top-0 bg-muted">
        <TableRow>
          <TableHead>数据表</TableHead>
          <TableHead className="w-36 text-right">行数</TableHead>
          <TableHead className="w-48 text-right">导出</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {datasets.map((dataset, i) => (
          <ExportRow
            key={dataset.key}
            dataset={dataset}
            index={i + 1}
            active={active}
            disabled={active !== null}
            onExport={onExport}
          />
        ))}
      </TableBody>
    </Table>
  );
}
