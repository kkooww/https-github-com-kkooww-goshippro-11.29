/** Read-only CSV helpers: RFC 4180 parsing, header-text matching, overlap filtering and chunking. */

export type CsvRow = string[];

/** Parses RFC 4180 CSV text: quoted cells may hold commas, quotes ("") and line breaks. A leading BOM is dropped. */
export function parseCsv(input: string): CsvRow[] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const rows: CsvRow[] = [];
  let row: CsvRow = [];
  let cell = "";
  let inQuotes = false;
  let pendingCell = false;
  const length = text.length;

  for (let i = 0; i < length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"' && cell === "") {
      inQuotes = true;
      pendingCell = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
      pendingCell = true;
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      pendingCell = false;
    } else {
      cell += ch;
      pendingCell = true;
    }
  }
  if (pendingCell || cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** Lower-cases and strips whitespace, separators and zero-width characters so header text compares reliably. */
export function normalizeHeader(text: string): string {
  return text.toLowerCase().replace(/[\s_\-\u200b\u00a0\ufeff]/g, "");
}

export interface HeaderSignature {
  /** Header texts that must all appear in one row. */
  required: readonly string[];
  /** Require whole-cell equality instead of "contains" (for very short headers). */
  exact?: boolean;
}

export interface HeaderMatch {
  /** Zero-based row index of the best matching row. */
  rowIndex: number;
  matched: string[];
  missing: string[];
}

const HEADER_SCAN_ROWS = 60;

function cellMatches(cell: string, wanted: string, exact: boolean): boolean {
  const normalized = normalizeHeader(cell);
  return exact ? normalized === wanted : normalized.includes(wanted);
}

/** Finds the row whose cells best match the required header texts, scanning the first rows only. */
export function matchHeaderRow(
  rows: readonly CsvRow[],
  signature: HeaderSignature,
): HeaderMatch | null {
  const wantedList = signature.required.map((text) => ({
    text,
    wanted: normalizeHeader(text),
  }));
  let best: HeaderMatch | null = null;
  const limit = Math.min(rows.length, HEADER_SCAN_ROWS);
  for (let r = 0; r < limit; r++) {
    const cells = rows[r];
    const matched: string[] = [];
    const missing: string[] = [];
    for (const { text, wanted } of wantedList) {
      const hit = cells.some((cell) =>
        cellMatches(cell, wanted, signature.exact === true),
      );
      (hit ? matched : missing).push(text);
    }
    if (matched.length === 0) continue;
    if (!best || matched.length > best.matched.length) {
      best = { rowIndex: r, matched, missing };
      if (missing.length === 0) break;
    }
  }
  return best;
}

/** Column names of a header row, without trailing empty cells. */
export function headerColumns(row: CsvRow): string[] {
  const columns = row.map((cell) => cell.trim());
  while (columns.length > 0 && columns[columns.length - 1] === "") {
    columns.pop();
  }
  return columns;
}

export interface DataRow {
  /** One-based row number in the source file. */
  fileRow: number;
  cells: string[];
}

/** Rows under the header that carry at least one non-empty cell; short rows are padded to the header width. */
export function collectDataRows(
  rows: readonly CsvRow[],
  headerIndex: number,
  width: number,
): DataRow[] {
  const out: DataRow[] = [];
  for (let r = headerIndex + 1; r < rows.length; r++) {
    const source = rows[r];
    if (!source.some((cell) => cell.trim() !== "")) continue;
    const cells = source.length < width ? [...source] : source;
    while (cells.length < width) cells.push("");
    out.push({ fileRow: r + 1, cells });
  }
  return out;
}

const TIME_WORDS = ["时间", "time", "date", "日期", "timestamp"];
const TIME_EXCLUDED = [
  "更新",
  "update",
  "导入",
  "import",
  "抓取",
  "编辑",
  "edit",
  "撤回",
  "revoke",
];

/** Same time-column rule the backend uses for time ranges, so the overlap window agrees with it. */
export function findTimeColumn(columns: readonly string[]): number | null {
  for (let i = 0; i < columns.length; i++) {
    const header = normalizeHeader(columns[i]);
    const wanted = TIME_WORDS.some((word) => header.includes(word));
    const unwanted = TIME_EXCLUDED.some((word) => header.includes(word));
    if (wanted && !unwanted) return i;
  }
  return null;
}

const TIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?\s*(Z|UTC|[+-]\d{2}:?\d{2})?$/i;

/** Epoch milliseconds for "YYYY-MM-DD[ hh:mm[:ss]][offset]"; no offset means Beijing time (UTC+8). */
export function parseCellTime(text: string): number | null {
  const m = TIME_PATTERN.exec(text.trim());
  if (!m) return null;
  let offsetMinutes = 480;
  const zone = m[7];
  if (zone) {
    if (/^(Z|UTC)$/i.test(zone)) offsetMinutes = 0;
    else {
      const digits = zone.replace(":", "");
      const sign = digits[0] === "-" ? -1 : 1;
      offsetMinutes =
        sign * (Number(digits.slice(1, 3)) * 60 + Number(digits.slice(3, 5)));
    }
  }
  const utc = Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4] ?? 0),
    Number(m[5] ?? 0),
    Number(m[6] ?? 0),
  );
  return Number.isNaN(utc) ? null : utc - offsetMinutes * 60_000;
}

/** Drops rows whose time is older than the cutoff; rows without a readable time are always kept. */
export function splitByCutoff(
  rows: readonly DataRow[],
  timeColumn: number | null,
  cutoffMs: number,
): { kept: DataRow[]; skipped: number } {
  if (timeColumn === null) return { kept: [...rows], skipped: 0 };
  const kept: DataRow[] = [];
  for (const row of rows) {
    const time = parseCellTime(row.cells[timeColumn] ?? "");
    if (time === null || time >= cutoffMs) kept.push(row);
  }
  return { kept, skipped: rows.length - kept.length };
}

export interface RowChunk {
  /** One-based file row of the first row; rows inside a chunk are contiguous. */
  firstRow: number;
  rows: string[][];
}

/** Approximate UTF-8 request size of one row: cell bytes plus a small per-cell encoding overhead. */
function rowBytes(cells: readonly string[]): number {
  let bytes = 0;
  for (const cell of cells) {
    bytes += 2;
    for (let i = 0; i < cell.length; i++) {
      const code = cell.charCodeAt(i);
      bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : 3;
    }
  }
  return bytes;
}

/**
 * Splits rows into chunks of at most `maxRows` rows and about `maxChars` UTF-8 bytes (backend limits: 5000 rows,
 * roughly 2 MB per call), never joining non-adjacent rows.
 */
export function chunkRows(
  rows: readonly DataRow[],
  maxRows = 1_500,
  maxChars = 900_000,
): RowChunk[] {
  const chunks: RowChunk[] = [];
  let current: RowChunk | null = null;
  let size = 0;
  let lastRow = -1;
  for (const row of rows) {
    const rowSize = rowBytes(row.cells);
    const full =
      current !== null &&
      (current.rows.length >= maxRows ||
        size + rowSize > maxChars ||
        row.fileRow !== lastRow + 1);
    if (current === null || full) {
      current = { firstRow: row.fileRow, rows: [] };
      chunks.push(current);
      size = 0;
    }
    current.rows.push(row.cells);
    size += rowSize;
    lastRow = row.fileRow;
  }
  return chunks;
}

/** One-based file rows already confirmed by the backend, from its chunk confirmations. */
export function coveredRowSet(
  confirmed: readonly { firstRowIndex: bigint; rowCount: bigint }[],
): Set<number> {
  const covered = new Set<number>();
  for (const chunk of confirmed) {
    const first = Number(chunk.firstRowIndex);
    const count = Number(chunk.rowCount);
    for (let i = 0; i < count; i++) covered.add(first + i);
  }
  return covered;
}
