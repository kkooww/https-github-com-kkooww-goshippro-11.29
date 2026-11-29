import {
  ConformanceLevel,
  FieldRequirement,
  type ReadStandard,
  type StandardField,
  type TabStandard,
} from "@/backend";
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

/** Expected conformance of a recognized file, computed with the same rules as the backend report. */
export interface ExpectedConformance {
  /** Standard tab the file maps to, or null when the standard has no matching tab. */
  standardTab: string | null;
  level: ConformanceLevel;
  missingRequired: string[];
  missingOptional: string[];
  unrecognizedColumns: string[];
}

/** The one standard tab whose short headers must match whole-cell. */
const EXACT_TAB = "工作方法";

/** Same normalisation as the backend: lower-case, drop spaces, underscores, hyphens and newlines. */
function normStd(text: string): string {
  return text.toLowerCase().replace(/[ _\-\n]/g, "");
}

function hasAny(header: string, words: readonly string[]): boolean {
  return words.some((word) => header.includes(normStd(word)));
}

function findStandardTab(
  standard: ReadStandard,
  tabName: string,
  headersNorm: string[],
): TabStandard | null {
  const byName = standard.tabs.find((s) =>
    hasAny(normStd(tabName), s.recognitionByName),
  );
  if (byName) return byName;
  const byHeader = standard.tabs.find((s) => {
    const exact = s.tab === EXACT_TAB;
    return s.recognitionByHeader.every((word) => {
      const n = normStd(word);
      return headersNorm.some((h) => (exact ? h === n : h.includes(n)));
    });
  });
  return byHeader ?? null;
}

function fieldHits(field: StandardField, header: string, exact: boolean) {
  if (exact) return field.headerSynonyms.some((s) => normStd(s) === header);
  return (
    hasAny(header, field.headerSynonyms) &&
    !hasAny(header, field.excludedHeaderWords)
  );
}

/** Maps file columns to standard fields (first column per field, first field per column), like the backend. */
export function expectedConformance(
  standard: ReadStandard,
  file: RecognizedFile,
): ExpectedConformance {
  const headers = file.columns.map((c) => c.trim());
  const headersNorm = headers.map(normStd);
  const std = findStandardTab(standard, file.signature.tab, headersNorm);
  if (!std) {
    return {
      standardTab: null,
      level: ConformanceLevel.nonConformant,
      missingRequired: [],
      missingOptional: [],
      unrecognizedColumns: headers,
    };
  }
  const exact = std.tab === EXACT_TAB;
  const fieldCols = std.fields.map((field) => {
    const index = headersNorm.findIndex(
      (h) => h !== "" && fieldHits(field, h, exact),
    );
    return index === -1 ? null : index;
  });
  const missingRequired: string[] = [];
  const missingOptional: string[] = [];
  std.fields.forEach((field, j) => {
    if (fieldCols[j] !== null) return;
    if (field.requirement === FieldRequirement.required) {
      missingRequired.push(field.name);
    } else {
      missingOptional.push(field.name);
    }
  });
  const unrecognizedColumns = headers.filter((_, i) => !fieldCols.includes(i));
  const level =
    missingRequired.length > 0
      ? ConformanceLevel.nonConformant
      : missingOptional.length > 0 || unrecognizedColumns.length > 0
        ? ConformanceLevel.partial
        : ConformanceLevel.conformant;
  return {
    standardTab: std.tab,
    level,
    missingRequired,
    missingOptional,
    unrecognizedColumns,
  };
}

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
