import {
  ConformanceLevel,
  FieldRequirement,
  IssueSeverity,
  type ReadReport,
  type ReadStandard,
  type ReportIssue,
  ReportStatus,
} from "@/backend";
import { formatBasisPoints, formatDateTime } from "./format";

export const READ_STANDARD_TITLE = "表格读取格式标准";

const CONFORMANCE_LABEL: Record<ConformanceLevel, string> = {
  [ConformanceLevel.conformant]: "符合",
  [ConformanceLevel.partial]: "部分符合",
  [ConformanceLevel.nonConformant]: "不符合",
};

const SEVERITY_LABEL: Record<IssueSeverity, string> = {
  [IssueSeverity.high]: "高",
  [IssueSeverity.medium]: "中",
  [IssueSeverity.low]: "低",
};

const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  [ReportStatus.notStarted]: "未开始",
  [ReportStatus.running]: "检查中",
  [ReportStatus.done]: "已完成",
};

const cell = (text: string) =>
  text
    .replace(/\|/g, "/")
    .replace(/\s*\n\s*/g, " ")
    .trim() || "—";

const joinList = (items: string[]) =>
  items.length === 0 ? "—" : items.map(cell).join("、");

/** 《表格读取格式标准》全文(Markdown)。 */
export function buildReadStandardMarkdown(
  standard: ReadStandard,
  generatedAt: string,
): string {
  const lines = [
    `# 《${READ_STANDARD_TITLE} ${standard.version}》`,
    "",
    `- 版本:${standard.version}`,
    `- 生效日期:${standard.effectiveDate}`,
    `- 表格类型:${standard.tabs.length} 类`,
    `- 导出时间:${generatedAt}`,
    "- 应用内查看:/read-standard(只读)",
    "",
    "> 本标准是上传文件的读取规则:按表头文字识别列,不写死列号;按(群 JID, 消息 ID)去重。执行手册 v2 第 2.1 节引用本标准。",
    "",
    "## 一、符合程度定义",
    "",
    "| 等级 | 定义 |",
    "| --- | --- |",
  ];
  for (const level of standard.conformanceLevels) {
    lines.push(`| ${cell(level.labelZh)} | ${cell(level.definitionZh)} |`);
  }
  lines.push("", "## 二、通用聊天记录规则", "");
  if (standard.generalChatRules.length === 0) lines.push("- 暂无");
  for (const rule of standard.generalChatRules) lines.push(`- ${rule}`);
  lines.push("", "## 三、各类表格标准", "");
  standard.tabs.forEach((tab, index) => {
    lines.push(
      `### 3.${index + 1} ${tab.tab}`,
      "",
      `- 用途:${cell(tab.purpose)}`,
      `- 按文件名识别:${joinList(tab.recognitionByName)}`,
      `- 按表头识别:${joinList(tab.recognitionByHeader)}`,
      `- 表头行规则:${cell(tab.headerRowRule)}`,
      `- 主键:${cell(tab.primaryKey)}`,
      `- 去重规则:${cell(tab.dedupRule)}`,
      `- 时间格式:${cell(tab.timeFormat)}(时区:${cell(tab.timeZone)})`,
      "",
      "| 字段 | 要求 | 含义 | 可接受的表头文字 | 排除词 | 值格式 |",
      "| --- | --- | --- | --- | --- | --- |",
    );
    for (const f of tab.fields) {
      const req = f.requirement === FieldRequirement.required ? "必需" : "可选";
      lines.push(
        `| ${cell(f.name)} | ${req} | ${cell(f.meaningZh)} | ${joinList(f.headerSynonyms)} | ${joinList(f.excludedHeaderWords)} | ${cell(f.valueFormat)} |`,
      );
    }
    lines.push("");
  });
  return lines.join("\n");
}

function issueLines(issues: ReportIssue[]): string[] {
  if (issues.length === 0) return ["- 无"];
  return issues.map(
    (i) => `- [${SEVERITY_LABEL[i.severity]}] ${i.tab}:${i.descriptionZh}`,
  );
}

/** 按标准检查已上传文件的最新导入报告(Markdown)。不含样例值。 */
export function buildReadReportMarkdown(
  report: ReadReport,
  generatedAt: string,
): string {
  const p = report.progress;
  const s = report.summary;
  const lines = [
    "# 按标准导入报告(最新)",
    "",
    `- 检查依据:《${s ? `${READ_STANDARD_TITLE} ${s.standardVersion}` : READ_STANDARD_TITLE}》`,
    `- 检查状态:${REPORT_STATUS_LABEL[p.status]}${p.stale ? "(有新上传,结果已过期,需重新检查)" : ""}`,
    `- 已扫描行数:${p.rowsScanned} / ${p.rowsTotal}`,
    `- 开始时间:${formatDateTime(p.startedAt)}`,
    `- 完成时间:${formatDateTime(p.finishedAt)}`,
    `- 导出时间:${generatedAt}`,
    "",
  ];
  if (p.status !== ReportStatus.done) {
    lines.push("> ⚠ 报告尚未完成,以下为当前已有结果。", "");
  }
  lines.push("## 一、总体结论", "");
  if (!s) {
    lines.push("- ⚠ 暂无汇总结果");
  } else {
    lines.push(
      `- 标准要求表格类型:${s.tabsExpected} 类,已上传:${s.tabsUploaded} 类`,
      `- 符合:${s.conformantCount};部分符合:${s.partialCount};不符合:${s.nonConformantCount}`,
      "",
      "### 主要问题",
      "",
      ...issueLines(s.issues),
    );
  }
  lines.push(
    "",
    "## 二、各表检查结果",
    "",
    "| 表格类型 | 文件名 | 已上传 | 结论 | 行数 | 表头行 | 缺少必需字段 | 缺少可选字段 | 未识别列 |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  );
  for (const t of report.tabs) {
    const header =
      t.headerRowIndex === undefined ? "—" : `第 ${t.headerRowIndex + 1n} 行`;
    lines.push(
      `| ${cell(t.tab)} | ${cell(t.fileName ?? "")} | ${t.uploaded ? "是" : "否"} | ${CONFORMANCE_LABEL[t.conformance]} | ${t.rowCount} | ${header} | ${joinList(t.missingRequired)} | ${joinList(t.missingOptional)} | ${joinList(t.unrecognizedColumns)} |`,
    );
  }
  lines.push("", "## 三、列映射明细", "");
  for (const t of report.tabs) {
    if (t.columns.length === 0) continue;
    lines.push(
      `### ${t.tab}`,
      "",
      `时间范围:${formatDateTime(t.timeStart)} ~ ${formatDateTime(t.timeEnd)}`,
      "",
      "| 列序 | 原表头 | 识别为 | 填充率 |",
      "| --- | --- | --- | --- |",
    );
    for (const c of t.columns) {
      lines.push(
        `| ${c.columnIndex + 1n} | ${cell(c.originalHeader)} | ${cell(c.mappedLabelZh)} | ${formatBasisPoints(c.fillRateBp)} |`,
      );
    }
    lines.push("", "问题:", "", ...issueLines(t.issues), "");
  }
  lines.push("");
  return lines.join("\n");
}
