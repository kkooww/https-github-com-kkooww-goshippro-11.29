import {
  type ColumnReport,
  IssueSeverity,
  type ReadReport,
  type ReportIssue,
  ReportStatus,
  type TabReport,
} from "@/backend";
import { Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { ConformanceBadge } from "@/components/standard/ConformanceBadge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  useReadReport,
  useReadReportProgress,
  useRunReadReport,
} from "@/hooks/useReadStandard";
import { formatBasisPoints, formatCount, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useState } from "react";

const SEVERITY: Record<
  IssueSeverity,
  { rank: number; label: string; cls: string }
> = {
  [IssueSeverity.high]: { rank: 0, label: "严重", cls: "badge-conform-none" },
  [IssueSeverity.medium]: {
    rank: 1,
    label: "中等",
    cls: "badge-conform-partial",
  },
  [IssueSeverity.low]: { rank: 2, label: "轻微", cls: "badge-conform-unknown" },
};

function sortIssues(issues: ReportIssue[]): ReportIssue[] {
  return [...issues].sort(
    (a, b) => SEVERITY[a.severity].rank - SEVERITY[b.severity].rank,
  );
}

/** Stable keys for names that may repeat (a CSV can carry duplicate headers). */
function withCounts(names: string[]): Array<[string, string]> {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    return [`${name}#${count}`, name];
  });
}

function meterClass(bp: bigint): string {
  if (bp >= 9000n) return "meter-fill-good";
  if (bp >= 5000n) return "meter-fill-mid";
  return "meter-fill-low";
}

function ReportProgressBar() {
  const progress = useReadReportProgress();
  const { state, isAdmin, run } = useRunReadReport();
  const data = progress.data;
  const generating =
    state.phase === "running" ||
    state.phase === "waiting" ||
    data?.status === ReportStatus.running;
  const scanned =
    state.phase === "running" ? state.rowsScanned : (data?.rowsScanned ?? 0n);
  const total =
    state.phase === "running" ? state.rowsTotal : (data?.rowsTotal ?? 0n);
  const percent =
    total === 0n ? 0 : Math.min(100, Number((scanned * 100n) / total));
  return (
    <div
      className="space-y-2 border-b px-4 py-3"
      data-ocid="upload.report.loading_state"
      aria-live="polite"
    >
      {generating && (
        <div className="space-y-1">
          <Progress
            value={percent}
            className="h-1.5"
            aria-label="读取报告生成进度"
          />
          <p className="text-xs text-muted-foreground tabular-nums">
            {state.phase === "waiting"
              ? "上传进行中,报告将在上传结束后继续生成"
              : `正在按标准检查已入库数据:已扫描 ${formatCount(scanned)} / ${formatCount(total)} 行(${percent}%)`}
          </p>
        </div>
      )}
      {!generating && data?.stale && (
        <p className="text-xs text-foreground">
          有新的上传,报告待更新{isAdmin ? "" : ",将由管理员端自动补跑"}。
        </p>
      )}
      {state.phase === "paused" && state.error && (
        <p
          role="alert"
          className="text-xs text-destructive"
          data-ocid="upload.report.error_state"
        >
          报告生成中断:{state.error}
        </p>
      )}
      {isAdmin && (
        <div className="flex flex-wrap gap-2">
          {state.phase === "paused" && (
            <Button
              type="button"
              size="sm"
              data-ocid="upload.report.primary_button"
              onClick={() => void run(false)}
            >
              继续生成
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={generating}
            data-ocid="upload.report.secondary_button"
            onClick={() => void run(true)}
          >
            <RefreshCw className="mr-1 size-3.5" aria-hidden="true" />
            重新检查全部
          </Button>
        </div>
      )}
    </div>
  );
}

function SummaryBlock({ report }: { report: ReadReport }) {
  const s = report.summary;
  if (!s) {
    return (
      <p className="px-4 py-3 text-sm text-muted-foreground">
        报告尚未生成完成,下方先显示已有的页签结果。
      </p>
    );
  }
  const tiles = [
    {
      label: "已上传页签",
      value: `${formatCount(s.tabsUploaded)} / ${formatCount(s.tabsExpected)}`,
      cls: "",
    },
    {
      label: "符合",
      value: formatCount(s.conformantCount),
      cls: "badge-conform-full",
    },
    {
      label: "部分符合",
      value: formatCount(s.partialCount),
      cls: "badge-conform-partial",
    },
    {
      label: "不符合",
      value: formatCount(s.nonConformantCount),
      cls: "badge-conform-none",
    },
  ];
  const issues = sortIssues(s.issues);
  return (
    <div className="space-y-3 px-4 py-3" data-ocid="upload.report.summary">
      <p className="text-xs text-muted-foreground">
        标准版本 {s.standardVersion}
      </p>
      <dl className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {tiles.map((t) => (
          <div
            key={t.label}
            className={cn("rounded-md border px-3 py-2", t.cls)}
          >
            <dt className="text-xs">{t.label}</dt>
            <dd className="font-display text-lg font-semibold tabular-nums">
              {t.value}
            </dd>
          </div>
        ))}
      </dl>
      {issues.length > 0 && (
        <div
          className="notice-issues rounded-md px-3 py-2"
          data-ocid="upload.report.issues_list"
        >
          <p className="mb-1 flex items-center gap-1.5 text-sm font-medium text-destructive">
            <AlertTriangle className="size-4" aria-hidden="true" />共{" "}
            {issues.length} 个问题(按严重度排序)
          </p>
          <ul className="max-h-56 space-y-1 overflow-auto">
            {issues.map((issue, i) => (
              <li
                key={`${issue.tab}|${issue.descriptionZh}`}
                className="flex items-start gap-2 text-xs"
                data-ocid={`upload.report.issue.${i + 1}`}
              >
                <span
                  className={cn(
                    "shrink-0 rounded-full px-1.5 py-0.5",
                    SEVERITY[issue.severity].cls,
                  )}
                >
                  {SEVERITY[issue.severity].label}
                </span>
                <span className="shrink-0 font-medium">{issue.tab}</span>
                <span className="min-w-0 break-words text-foreground">
                  {issue.descriptionZh}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function NameTags({
  label,
  names,
  cls,
}: { label: string; names: string[]; cls: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-1.5">
      <span className="w-20 shrink-0 text-xs text-muted-foreground">
        {label}
      </span>
      {names.length === 0 ? (
        <span className="text-xs">无</span>
      ) : (
        withCounts(names).map(([key, n]) => (
          <span key={key} className={cn("rounded px-1.5 py-0.5 text-xs", cls)}>
            {n || "(空表头)"}
          </span>
        ))
      )}
    </div>
  );
}

function ColumnRow({ col, index }: { col: ColumnReport; index: number }) {
  const percent = Math.min(100, Number(col.fillRateBp) / 100);
  return (
    <tr data-ocid={`upload.report.column_row.${index + 1}`}>
      <td className="max-w-48 break-words">
        {col.originalHeader || "(空表头)"}
      </td>
      <td>
        {col.mappedField ? (
          <span className="font-mono text-xs">{col.mappedLabelZh}</span>
        ) : (
          <span className="badge-conform-unknown rounded px-1.5 py-0.5 text-xs">
            未识别
          </span>
        )}
      </td>
      <td className="min-w-40">
        <div className="flex items-center gap-2">
          <div
            className="meter-track"
            role="img"
            aria-label={`填充率 ${formatBasisPoints(col.fillRateBp)}`}
          >
            <div
              className={cn("h-full", meterClass(col.fillRateBp))}
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="w-12 shrink-0 text-right text-xs tabular-nums">
            {formatBasisPoints(col.fillRateBp)}
          </span>
        </div>
      </td>
      <td
        className="max-w-56 truncate font-mono text-xs"
        title={col.sampleValue}
      >
        {col.sampleValue ?? "—"}
      </td>
    </tr>
  );
}

function TabDetail({ tab }: { tab: TabReport }) {
  const meta = [
    { label: "识别为", value: tab.recognizedTab ?? "未识别" },
    { label: "文件", value: tab.fileName ?? (tab.uploaded ? "—" : "未上传") },
    {
      label: "表头行",
      value:
        tab.headerRowIndex === undefined
          ? "—"
          : `第 ${String(tab.headerRowIndex)} 行`,
    },
    { label: "行数", value: formatCount(tab.rowCount) },
    {
      label: "时间范围",
      value:
        tab.timeStart === undefined && tab.timeEnd === undefined
          ? "未识别"
          : `${formatDateTime(tab.timeStart)} ~ ${formatDateTime(tab.timeEnd)}`,
    },
  ];
  return (
    <div className="min-w-0 space-y-3 p-4" data-ocid="upload.report.tab_detail">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-display text-base font-semibold">{tab.tab}</h3>
        <ConformanceBadge level={tab.conformance} />
      </div>
      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {meta.map((m) => (
          <div key={m.label} className="flex min-w-0 gap-2">
            <dt className="shrink-0 text-muted-foreground">{m.label}</dt>
            <dd className="min-w-0 break-words tabular-nums">{m.value}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-1.5">
        <NameTags
          label="缺少必填"
          names={tab.missingRequired}
          cls="tag-required"
        />
        <NameTags
          label="缺少可选"
          names={tab.missingOptional}
          cls="tag-optional"
        />
        <NameTags
          label="未识别列"
          names={tab.unrecognizedColumns}
          cls="badge-conform-unknown"
        />
      </div>
      {tab.columns.length > 0 && (
        <div className="max-h-[28rem] overflow-auto rounded-md border">
          <table
            className="table-spec min-w-[40rem]"
            data-ocid="upload.report.column_table"
          >
            <thead>
              <tr>
                <th>原始表头</th>
                <th>标准字段</th>
                <th>填充率</th>
                <th>脱敏样例</th>
              </tr>
            </thead>
            <tbody>
              {tab.columns.map((col, i) => (
                <ColumnRow key={String(col.columnIndex)} col={col} index={i} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function TabsView({ report }: { report: ReadReport }) {
  const [selected, setSelected] = useState(0);
  const tabs = report.tabs;
  const current = tabs[Math.min(selected, tabs.length - 1)];
  return (
    <div className="grid border-t md:grid-cols-[15rem_1fr]">
      <nav
        aria-label={`页签类型 (${tabs.length})`}
        className="border-b md:border-b-0 md:border-r"
      >
        <p className="px-4 pt-3 text-sm font-semibold">
          页签类型 ({tabs.length})
        </p>
        <ul className="p-2">
          {tabs.map((tab, i) => (
            <li key={tab.tab}>
              <button
                type="button"
                aria-current={tab === current ? "true" : undefined}
                data-ocid={`upload.report.tab.${i + 1}`}
                onClick={() => setSelected(i)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  tab === current && "bg-secondary font-medium",
                )}
              >
                <span className="min-w-0 truncate">
                  {i + 1}. {tab.tab}
                </span>
                {tab.uploaded ? (
                  <ConformanceBadge level={tab.conformance} />
                ) : (
                  <span className="badge-conform-unknown shrink-0 rounded-full px-2 py-0.5 text-xs">
                    未上传
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {current && <TabDetail tab={current} />}
    </div>
  );
}

/** Standard-based conformance report of the already stored uploads. */
export function StandardReportPanel() {
  const report = useReadReport();
  return (
    <Panel
      title="按标准的读取报告"
      bodyClassName="p-0"
      className="overflow-hidden"
    >
      <div data-ocid="upload.report.panel">
        <ReportProgressBar />
        <QueryBoundary
          query={report}
          isEmpty={(data) => data.tabs.length === 0 && !data.summary}
          emptyTitle="报告还未生成"
          emptyDescription="已入库的上传会自动按读取格式标准检查,无需重新上传;生成后这里会显示每个页签的结果。"
        >
          {(data) => (
            <>
              <SummaryBlock report={data} />
              {data.tabs.length > 0 && <TabsView report={data} />}
            </>
          )}
        </QueryBoundary>
      </div>
    </Panel>
  );
}
