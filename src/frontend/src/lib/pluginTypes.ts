/** Knowledge pack format read by the Chrome extension (formatVersion 1). */
export const PACK_FORMAT_VERSION = 1;
/** customerKey of scenarios that are not tied to one customer. */
export const COMMON_CUSTOMER_KEY = "common";
/** Only this approvedStatus text makes a suggestion usable by the extension. */
export const APPROVED_TEXT = "approved";

export interface PackGroup {
  groupName: string;
  customerName: string;
  customerKey: string;
}

export interface PackSource {
  kind: "case" | "rule" | "template";
  id: string;
  title: string;
  approvedStatus: string;
  version: string;
}

export interface PackOption {
  id: string;
  label: string;
  language: string;
  draft: string;
  rationaleZh: string;
  sources: PackSource[];
}

export interface PackScenario {
  id: string;
  /** Customer key of a mapped group, or "common". */
  customerKey: string;
  topic: string;
  topicLabel: string;
  keywords: string[];
  evidenceSufficient: boolean;
  options: PackOption[];
}

export interface PackMustEscalate {
  topic: string;
  label: string;
  keywords: string[];
  reasonZh: string;
}

export interface PluginPack {
  formatVersion: number;
  packVersion: string;
  generatedAt: string;
  groups: PackGroup[];
  scenarios: PackScenario[];
  mustEscalate: PackMustEscalate[];
}

/* ---------- Browser plugin log file ---------- */

export interface PluginLogRecord {
  id: string;
  /** ISO time text written by the plugin. */
  occurredAt: string;
  groupName: string;
  scenarioId: string;
  topic: string;
  suggestionId: string;
  suggestionText: string;
  finalText: string;
}

export interface PluginLogFile {
  formatVersion: number;
  exportedAt: string;
  records: PluginLogRecord[];
}

export type ParsePluginLogResult =
  | { ok: true; records: PluginLogRecord[]; exportedAt: string }
  | { ok: false; error: string };

const LOG_TEXT_FIELDS = [
  ["id", "记录编号"],
  ["occurredAt", "发生时间"],
  ["groupName", "群名"],
  ["scenarioId", "场景编号"],
  ["topic", "主题"],
  ["suggestionId", "建议编号"],
  ["suggestionText", "建议原文"],
  ["finalText", "最终文本"],
] as const satisfies ReadonlyArray<readonly [keyof PluginLogRecord, string]>;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validates the text of a plugin log file; returns records or a Chinese error message. */
export function parsePluginLog(text: string): ParsePluginLogResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return {
      ok: false,
      error: "文件不是有效的 JSON,请选择插件导出的记录文件。",
    };
  }
  if (!isObject(data)) {
    return { ok: false, error: "文件内容格式不正确,应为插件导出的记录文件。" };
  }
  if (data.formatVersion !== 1) {
    return {
      ok: false,
      error: `不支持的记录文件版本(${String(data.formatVersion ?? "未标注")}),需要版本 1。`,
    };
  }
  if (typeof data.exportedAt !== "string" || data.exportedAt === "") {
    return { ok: false, error: "记录文件缺少导出时间(exportedAt)。" };
  }
  if (!Array.isArray(data.records)) {
    return { ok: false, error: "记录文件缺少记录列表(records)。" };
  }
  const records: PluginLogRecord[] = [];
  const seen = new Set<string>();
  for (const [index, raw] of data.records.entries()) {
    if (!isObject(raw)) {
      return { ok: false, error: `第 ${index + 1} 条记录格式不正确。` };
    }
    const record: Record<string, string> = {};
    for (const [field, label] of LOG_TEXT_FIELDS) {
      const value = raw[field];
      if (typeof value !== "string") {
        return {
          ok: false,
          error: `第 ${index + 1} 条记录缺少「${label}」(${field})。`,
        };
      }
      record[field] = value;
    }
    if (record.id.trim() === "") {
      return { ok: false, error: `第 ${index + 1} 条记录的编号为空。` };
    }
    if (Number.isNaN(new Date(record.occurredAt).getTime())) {
      return {
        ok: false,
        error: `第 ${index + 1} 条记录的发生时间无法识别。`,
      };
    }
    if (seen.has(record.id)) continue;
    seen.add(record.id);
    records.push({
      id: record.id,
      occurredAt: record.occurredAt,
      groupName: record.groupName,
      scenarioId: record.scenarioId,
      topic: record.topic,
      suggestionId: record.suggestionId,
      suggestionText: record.suggestionText,
      finalText: record.finalText,
    });
  }
  return { ok: true, records, exportedAt: data.exportedAt };
}
