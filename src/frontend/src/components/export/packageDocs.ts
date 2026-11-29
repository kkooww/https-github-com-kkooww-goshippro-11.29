import type { Overview, ReadReport, ReadStandard } from "@/backend";
import { StepState } from "@/backend";
import { type ZipEntry, serializeRows } from "@/lib/exporters";
import { APP_NAME, STEP_STATE_LABEL } from "@/lib/labels";
import {
  READ_STANDARD_TITLE,
  buildReadReportMarkdown,
  buildReadStandardMarkdown,
} from "@/lib/readStandardDoc";
import type { ExportDataset } from "./datasets";

const STANDARD_PATH = "standards/read_standard_v1.md";
const REPORT_PATH = "standards/read_report_latest.md";

export interface DatasetResult {
  dataset: ExportDataset;
  /** null when the table could not be read. */
  rows: unknown[] | null;
  error?: string;
}

const cell = (text: string) =>
  text.replace(/\|/g, "/").replace(/\s*\n\s*/g, " ");

function stepMark(state: StepState): string {
  return state === StepState.done ? "已完成" : "⚠ 未完成";
}

export function buildProgressMarkdown(
  overview: Overview | null,
  overviewError: string | null,
  generatedAt: string,
): string {
  const lines = ["# 进度与缺失项", "", `生成时间:${generatedAt}`, ""];
  if (!overview) {
    lines.push(
      `> ⚠ 未能读取总览进度(${overviewError ?? "未知原因"}),以下章节缺失,请到应用「总览」页核对。`,
      "",
    );
    return lines.join("\n");
  }
  lines.push(
    "## 流程步骤",
    "",
    "| 步骤 | 状态 | 标记 | 说明 |",
    "| --- | --- | --- | --- |",
  );
  for (const s of overview.steps) {
    lines.push(
      `| ${cell(s.name)} | ${STEP_STATE_LABEL[s.state]} | ${stepMark(s.state)} | ${cell(s.detail)} |`,
    );
  }
  lines.push(
    "",
    "## 交付物进度",
    "",
    "| 交付物 | 进度 | 标记 | 说明 |",
    "| --- | --- | --- | --- |",
  );
  for (const d of overview.deliverables) {
    const pct = Number(d.progressPct);
    lines.push(
      `| ${cell(d.name)} | ${pct}% | ${pct >= 100 ? "已完成" : "⚠ 未完成"} | ${cell(d.detail)} |`,
    );
  }
  const p = overview.pending;
  lines.push(
    "",
    "## 待办数量",
    "",
    `- 待审案例:${p.cases}`,
    `- 待审规则:${p.rules}`,
    `- 待审模板:${p.templates}`,
    `- 待处理冲突/缺失:${p.exceptions}(其中阻塞项 ${p.blockingExceptions})`,
    `- 影子回复:${overview.shadowPaused ? "已暂停" : "运行中(只记录不外发)"}`,
    "",
    "## 缺失项",
    "",
  );
  if (overview.missingItems.length === 0) lines.push("- 暂无登记的缺失项");
  for (const item of overview.missingItems) lines.push(`- ⚠ ${item}`);
  lines.push("");
  return lines.join("\n");
}

export function buildReadme(
  results: DatasetResult[],
  overview: Overview | null,
  generatedAt: string,
  docs: StandardDocs,
): string {
  const incompleteSteps =
    overview?.steps.filter((s) => s.state !== StepState.done) ?? [];
  const doneSteps =
    overview?.steps.filter((s) => s.state === StepState.done) ?? [];
  const lines = [
    `# ${APP_NAME} · 交接包`,
    "",
    `生成时间:${generatedAt}`,
    "",
    "本包由应用「导出与交接」页面一键生成,包含当前已有的全部成果;未完成的部分已在 PROGRESS.md 中标记。",
    "所有数据均为**已脱敏**版本,不含手机号、群标识与金额;原始证据只能由管理员单独导出。",
    "",
    "## 一、已完成",
    "",
  ];
  if (!overview) lines.push("- ⚠ 总览进度读取失败,请到应用「总览」页核对。");
  else if (doneSteps.length === 0) lines.push("- 暂无已完成的流程步骤");
  for (const s of doneSteps) lines.push(`- ${s.name}:${s.detail}`);
  lines.push("", "## 二、未完成 / 待处理", "");
  for (const s of incompleteSteps) {
    lines.push(`- ⚠ ${s.name}(${STEP_STATE_LABEL[s.state]}):${s.detail}`);
  }
  for (const item of overview?.missingItems ?? [])
    lines.push(`- ⚠ 缺失项:${item}`);
  if (!docs.standard) lines.push(`- ⚠ 读取格式标准未取得:${STANDARD_PATH}`);
  if (!docs.report) lines.push(`- ⚠ 按标准导入报告未取得:${REPORT_PATH}`);
  if (
    overview &&
    docs.standard &&
    docs.report &&
    incompleteSteps.length === 0 &&
    overview.missingItems.length === 0
  ) {
    lines.push("- 暂无");
  }
  lines.push(
    "",
    "## 三、数据表清单",
    "",
    "| 数据表 | 行数 | CSV | JSONL | 备注 |",
    "| --- | --- | --- | --- | --- |",
  );
  for (const { dataset, rows, error } of results) {
    const base = dataset.fileBase;
    if (rows === null) {
      lines.push(
        `| ${dataset.label} | - | - | - | ⚠ 读取失败:${cell(error ?? "未知错误")} |`,
      );
    } else {
      lines.push(
        `| ${dataset.label} | ${rows.length} | data/csv/${base}.csv | data/jsonl/${base}.jsonl | ${rows.length === 0 ? "暂无数据(文件为空)" : cell(dataset.description)} |`,
      );
    }
  }
  lines.push(
    "",
    "## 四、在哪里导出",
    "",
    "- 打开应用左侧导航「导出与交接」。",
    "- 单表导出:在表格中点击对应行的 CSV 或 JSONL。",
    "- 完整包:点击「下载完整交接包」,随时可用,哪怕只完成了部分步骤。",
    "- 原始证据(含手机号、群标识、金额):仅管理员可在页面底部的受限区导出,并需确认风险提示。",
    "",
    "## 五、其他 agent 如何继续",
    "",
    "1. 先读 manual/execution_manual_v2.md(执行手册 v2:工作标准、流程、验收标准)。",
    `2. 读取上传文件时以 ${STANDARD_PATH}(《表格读取格式标准 v1》)为准,最新检查结果见 ${REPORT_PATH}。`,
    "3. 再读 PROGRESS.md,从标记为「⚠ 未完成」的步骤和缺失项接手。",
    "4. 数据在 data/jsonl 下(保留完整嵌套结构);data/csv 为同内容的表格版本,多行文本已按 CSV 规范加引号,嵌套字段为 JSON 文本。",
    "5. 时间字段为 ISO 8601(UTC);标识字段为数字或文本。",
    "6. 规则与模板进入检索前必须人工审批,过期立即不再检索;指定场景一律转人工。",
    "7. 影子回复只记录与复制,不得向客户外发。",
    "8. 增量读取使用 48 小时重叠窗口,按 (群 JID, 消息 ID) 去重;请勿修改源表格。",
    "",
    "## 六、目录结构",
    "",
    "- README.md:本文件",
    "- PROGRESS.md:进度与缺失项",
    "- manual/execution_manual_v2.md:执行手册 v2",
    `- ${STANDARD_PATH}:《表格读取格式标准 v1》(只读)`,
    `- ${REPORT_PATH}:按标准导入报告(最新)`,
    "- data/csv/*.csv:各表 CSV(UTF-8,带 BOM)",
    "- data/jsonl/*.jsonl:各表 JSONL(每行一条记录)",
    "",
  );
  return lines.join("\n");
}

/** Reading standard and latest standard-based report; null when not available yet. */
export interface StandardDocs {
  standard: ReadStandard | null;
  standardError: string | null;
  report: ReadReport | null;
  reportError: string | null;
}

function unavailableDoc(title: string, reason: string | null): string {
  return [
    `# ${title}`,
    "",
    `> ⚠ 导出时尚未取得(${reason ?? "暂无数据"}),请到应用「表格读取格式标准」页(/read-standard)查看后重新导出。`,
    "",
  ].join("\n");
}

export function buildPackageEntries(
  results: DatasetResult[],
  overview: Overview | null,
  overviewError: string | null,
  manualText: string,
  generatedAt: string,
  docs: StandardDocs,
): ZipEntry[] {
  const entries: ZipEntry[] = [
    {
      path: "README.md",
      content: buildReadme(results, overview, generatedAt, docs),
    },
    {
      path: "PROGRESS.md",
      content: buildProgressMarkdown(overview, overviewError, generatedAt),
    },
    { path: "manual/execution_manual_v2.md", content: manualText },
    {
      path: STANDARD_PATH,
      content: docs.standard
        ? buildReadStandardMarkdown(docs.standard, generatedAt)
        : unavailableDoc(`《${READ_STANDARD_TITLE} v1》`, docs.standardError),
    },
    {
      path: REPORT_PATH,
      content: docs.report
        ? buildReadReportMarkdown(docs.report, generatedAt)
        : unavailableDoc("按标准导入报告(最新)", docs.reportError),
    },
  ];
  for (const { dataset, rows } of results) {
    if (rows === null) continue;
    entries.push(
      {
        path: `data/csv/${dataset.fileBase}.csv`,
        content: serializeRows(rows, "csv"),
      },
      {
        path: `data/jsonl/${dataset.fileBase}.jsonl`,
        content: serializeRows(rows, "jsonl"),
      },
    );
  }
  return entries;
}
