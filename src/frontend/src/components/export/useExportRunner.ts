import {
  type ExportFormat,
  downloadText,
  fileStamp,
  serializeRows,
} from "@/lib/exporters";
import { errorText } from "@/lib/format";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import type { ExportDataset } from "./datasets";

export interface RunnerProgress {
  key: string;
  format: ExportFormat;
  loaded: number;
  total: number;
}

/** Loads every page of one table, serialises it and triggers a browser download. */
export function useExportRunner() {
  const [active, setActive] = useState<RunnerProgress | null>(null);

  const run = useCallback(
    async (dataset: ExportDataset, format: ExportFormat) => {
      setActive({ key: dataset.key, format, loaded: 0, total: 0 });
      try {
        const rows = await dataset.load((loaded, total) =>
          setActive({ key: dataset.key, format, loaded, total }),
        );
        if (rows.length === 0) {
          toast.info(`「${dataset.label}」暂无数据,已导出空文件`);
        }
        downloadText(
          serializeRows(rows, format),
          `${dataset.fileBase}_${fileStamp()}.${format}`,
          format,
        );
        if (rows.length > 0) {
          toast.success(`已导出「${dataset.label}」${rows.length} 行`);
        }
      } catch (error) {
        toast.error(`导出「${dataset.label}」失败:${errorText(error)}`);
      } finally {
        setActive(null);
      }
    },
    [],
  );

  return { active, run };
}
