import {
  type DataRow,
  collectDataRows,
  headerColumns,
  matchHeaderRow,
  parseCsv,
} from "@/lib/csv";
import { TAB_SIGNATURES, type TabSignature } from "./tab-signatures";

export interface RecognizedFile {
  kind: "recognized";
  signature: TabSignature;
  /** One-based header row number in the file. */
  headerRow: number;
  columns: string[];
  dataRows: DataRow[];
}

export interface BlockedFile {
  kind: "blocked";
  /** Missing-item message shown instead of guessing. */
  message: string;
  missing: string[];
}

export type FileAnalysis = RecognizedFile | BlockedFile;

/** Reads the file as text (never writes to it), parses it and detects its tab from header text. */
export async function analyzeFile(file: File): Promise<FileAnalysis> {
  let text: string;
  try {
    text = await file.text();
  } catch {
    return {
      kind: "blocked",
      message: "无法读取该文件,请确认文件未被占用后重新拖入。",
      missing: [],
    };
  }
  const rows = parseCsv(text);
  if (rows.length === 0) {
    return {
      kind: "blocked",
      message: "文件为空,没有可识别的内容。",
      missing: [],
    };
  }

  let partial: {
    signature: TabSignature;
    missing: string[];
    ratio: number;
  } | null = null;
  for (const signature of TAB_SIGNATURES) {
    const match = matchHeaderRow(rows, signature);
    if (!match) continue;
    if (match.missing.length === 0) {
      const columns = headerColumns(rows[match.rowIndex]);
      const dataRows = collectDataRows(rows, match.rowIndex, columns.length);
      if (dataRows.length === 0) {
        return {
          kind: "blocked",
          message: `已识别为「${signature.tab}」,但表头下没有数据行,已停止。`,
          missing: ["数据行"],
        };
      }
      return {
        kind: "recognized",
        signature,
        headerRow: match.rowIndex + 1,
        columns,
        dataRows,
      };
    }
    const ratio = match.matched.length / signature.required.length;
    if (
      match.matched.length >= 2 &&
      ratio >= 0.5 &&
      (!partial || ratio > partial.ratio)
    ) {
      partial = { signature, missing: match.missing, ratio };
    }
  }

  if (partial) {
    return {
      kind: "blocked",
      message: `最接近「${partial.signature.tab}」,但缺少必需字段:${partial.missing.join("、")}。已停止,不做猜测。`,
      missing: partial.missing,
    };
  }
  return {
    kind: "blocked",
    message: "未识别该页签:前 60 行内没有任何已知页签的表头。已停止,不做猜测。",
    missing: ["可识别的表头行"],
  };
}
