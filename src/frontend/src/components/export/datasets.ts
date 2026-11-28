import type { CoverageReport } from "@/backend";
import { useBackendReady } from "@/hooks/useBackend";
import {
  useExportCases,
  useExportDeidEvalCases,
  useExportDeidMessages,
  useExportDeidShadowRecords,
  useExportExceptions,
  useExportRawMessages,
  useExportRawRows,
  useExportRules,
  useExportTemplates,
} from "@/hooks/useExports";
import { fetchAllPages } from "@/lib/exporters";
import type { PageOf } from "@/lib/types";
import { useMemo } from "react";

export type ProgressFn = (loaded: number, total: number) => void;

export interface ExportDataset {
  key: string;
  label: string;
  description: string;
  /** File name without extension. */
  fileBase: string;
  /** Raw evidence layer: administrators only, behind a warning. */
  restricted: boolean;
  load: (onProgress?: ProgressFn) => Promise<unknown[]>;
  count: () => Promise<number>;
}

type FetchPage<T> = (offset: number, limit: number) => Promise<PageOf<T>>;

interface Meta {
  key: string;
  label: string;
  description: string;
  fileBase: string;
  restricted?: boolean;
}

function paged<T>(meta: Meta, fetchPage: FetchPage<T>): ExportDataset {
  return {
    ...meta,
    restricted: meta.restricted ?? false,
    load: (onProgress) => fetchAllPages(fetchPage, onProgress),
    count: async () => Number((await fetchPage(0, 1)).total),
  };
}

function whole(meta: Meta, loadAll: () => Promise<unknown[]>): ExportDataset {
  return {
    ...meta,
    restricted: false,
    load: loadAll,
    count: async () => (await loadAll()).length,
  };
}

/** Flatten the coverage report into one row per summary item, gap or group. */
export function coverageRows(report: CoverageReport): unknown[] {
  const summary: Record<string, string | number | boolean>[] = [
    { section: "汇总", item: "采集状态", value: report.collectionStatus },
    {
      section: "汇总",
      item: "有消息的群数",
      value: Number(report.groupsWithMessages),
    },
    {
      section: "汇总",
      item: "无消息的群数",
      value: Number(report.groupsWithoutMessages),
    },
    {
      section: "汇总",
      item: "历史完整性未知",
      value: report.historyCompletenessUnknown,
    },
    {
      section: "汇总",
      item: "隐藏快照已过期",
      value: report.staleHiddenSnapshot,
    },
  ];
  const missing = report.missingItems.map((item) => ({
    section: "缺失项",
    item,
  }));
  const groups = report.groups.map((g) => ({ section: "群覆盖", ...g }));
  return [...summary, ...missing, ...groups];
}

const NOT_READY = "后端尚未就绪,请稍后重试";

export function useExportDatasets(): {
  standard: ExportDataset[];
  restricted: ExportDataset[];
} {
  const { actor } = useBackendReady();
  const { mutateAsync: exportCases } = useExportCases();
  const { mutateAsync: exportDeidEval } = useExportDeidEvalCases();
  const { mutateAsync: exportDeidShadow } = useExportDeidShadowRecords();
  const { mutateAsync: exportRules } = useExportRules();
  const { mutateAsync: exportTemplates } = useExportTemplates();
  const { mutateAsync: exportExceptions } = useExportExceptions();
  const { mutateAsync: exportDeid } = useExportDeidMessages();
  const { mutateAsync: exportRawMessages } = useExportRawMessages();
  const { mutateAsync: exportRawRows } = useExportRawRows();

  return useMemo(() => {
    const need = () => {
      if (!actor) throw new Error(NOT_READY);
      return actor;
    };
    const standard: ExportDataset[] = [
      paged(
        {
          key: "cases",
          label: "案例库",
          description: "脱敏事件案例,含时间线、角色与状态",
          fileBase: "cases",
        },
        (offset, limit) => exportCases({ offset, limit }),
      ),
      paged(
        {
          key: "rules",
          label: "规则",
          description: "规则库,含审批状态与有效期",
          fileBase: "rules",
        },
        (offset, limit) => exportRules({ offset, limit }),
      ),
      paged(
        {
          key: "templates",
          label: "回复模板",
          description: "客户回复模板与禁止承诺",
          fileBase: "templates",
        },
        (offset, limit) => exportTemplates({ offset, limit }),
      ),
      paged(
        {
          key: "exceptions",
          label: "冲突与升级",
          description: "冲突、缺失信息与人工升级清单",
          fileBase: "exceptions",
        },
        (offset, limit) => exportExceptions({ offset, limit }),
      ),
      paged(
        {
          key: "deid-messages",
          label: "脱敏消息",
          description: "已脱敏的聊天消息,不含手机号、群标识与金额",
          fileBase: "deidentified_messages",
        },
        (offset, limit) => exportDeid({ offset, limit }),
      ),
      paged(
        {
          key: "eval-cases",
          label: "评测用例",
          description: "脱敏后的评测问题、期望动作与禁止承诺",
          fileBase: "eval_cases",
        },
        (offset, limit) => exportDeidEval({ offset, limit }),
      ),
      paged(
        {
          key: "eval-runs",
          label: "评测运行",
          description: "每次评测的得分、硬门槛与逐条结果",
          fileBase: "eval_runs",
        },
        (offset, limit) => need().listEvalRuns(BigInt(offset), BigInt(limit)),
      ),
      paged(
        {
          key: "revisions",
          label: "变更记录",
          description: "案例、规则、模板的版本变更记录",
          fileBase: "revisions",
        },
        (offset, limit) => need().listRevisions(BigInt(offset), BigInt(limit)),
      ),
      paged(
        {
          key: "snapshots",
          label: "快照",
          description: "规则与模板的版本快照,可用于回滚",
          fileBase: "snapshots",
        },
        (offset, limit) => need().listSnapshots(BigInt(offset), BigInt(limit)),
      ),
      paged(
        {
          key: "shadow",
          label: "影子回复记录",
          description: "脱敏后的回复草稿与人工标注,只记录不外发",
          fileBase: "shadow_records",
        },
        (offset, limit) => exportDeidShadow({ offset, limit }),
      ),
      whole(
        {
          key: "dictionary",
          label: "数据字典",
          description: "每个表的列、主键、时间范围与风险",
          fileBase: "data_dictionary",
        },
        async () => need().getDataDictionary(),
      ),
      whole(
        {
          key: "coverage",
          label: "覆盖报告",
          description: "采集状态、缺失项与各群消息覆盖",
          fileBase: "coverage_report",
        },
        async () => coverageRows(await need().getCoverageReport()),
      ),
    ];
    const restricted: ExportDataset[] = [
      paged(
        {
          key: "raw-messages",
          label: "原始消息",
          description: "含手机号、群标识与金额的原始聊天消息",
          fileBase: "RESTRICTED_raw_messages",
          restricted: true,
        },
        (offset, limit) => exportRawMessages({ offset, limit }),
      ),
      paged(
        {
          key: "raw-rows",
          label: "原始数据行",
          description: "全部表的原始行,含手机号、群标识与金额",
          fileBase: "RESTRICTED_raw_rows",
          restricted: true,
        },
        (offset, limit) => exportRawRows({ offset, limit, tab: null }),
      ),
    ];
    return { standard, restricted };
  }, [
    actor,
    exportCases,
    exportDeidEval,
    exportDeidShadow,
    exportRules,
    exportTemplates,
    exportExceptions,
    exportDeid,
    exportRawMessages,
    exportRawRows,
  ]);
}
