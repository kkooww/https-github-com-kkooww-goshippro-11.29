import { timestampToDate } from "@/lib/format";
import type { PageOf } from "@/lib/types";

export type ExportFormat = "csv" | "jsonl";

export const EXPORT_FORMAT_LABEL: Record<ExportFormat, string> = {
  csv: "CSV",
  jsonl: "JSONL",
};

/** Rows requested per backend call while paging through a table. */
export const EXPORT_PAGE_SIZE = 200;

/* ---------- Value normalisation ---------- */

const TIME_KEY = /(At|Time|Date|Start|End)$|^at$/;

interface PrincipalLike {
  toText: () => string;
}

function isPrincipalLike(value: unknown): value is PrincipalLike {
  return (
    typeof value === "object" &&
    value !== null &&
    "toText" in value &&
    typeof (value as { toText: unknown }).toText === "function"
  );
}

/**
 * Turn backend values into JSON-safe values: nanosecond timestamps become ISO
 * text, bigints become numbers (or text when too large), principals become text.
 */
export function normalizeValue(value: unknown, key = ""): unknown {
  if (value === undefined || value === null) return value;
  if (typeof value === "bigint") {
    if (TIME_KEY.test(key)) {
      const date = timestampToDate(value);
      if (date) return date.toISOString();
    }
    const asNumber = Number(value);
    return Number.isSafeInteger(asNumber) ? asNumber : value.toString();
  }
  if (typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => normalizeValue(v, key));
  if (isPrincipalLike(value)) return value.toText();
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    const normalized = normalizeValue(v, k);
    if (normalized !== undefined) out[k] = normalized;
  }
  return out;
}

function toRecord(row: unknown): Record<string, unknown> {
  const normalized = normalizeValue(row);
  if (
    typeof normalized === "object" &&
    normalized !== null &&
    !Array.isArray(normalized)
  ) {
    return normalized as Record<string, unknown>;
  }
  return { value: normalized };
}

/* ---------- CSV / JSONL ---------- */

function cellText(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

/** RFC 4180 escaping: quote cells with commas, quotes or line breaks. */
export function csvEscape(text: string): string {
  if (/[",\r\n]/.test(text) || text !== text.trim()) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

const CSV_BOM = "\uFEFF";

export function toCsv(rows: unknown[]): string {
  const records = rows.map(toRecord);
  const columns: string[] = [];
  const seen = new Set<string>();
  for (const record of records) {
    for (const key of Object.keys(record)) {
      if (!seen.has(key)) {
        seen.add(key);
        columns.push(key);
      }
    }
  }
  if (columns.length === 0) return CSV_BOM;
  const lines = [columns.map(csvEscape).join(",")];
  for (const record of records) {
    lines.push(columns.map((c) => csvEscape(cellText(record[c]))).join(","));
  }
  return `${CSV_BOM}${lines.join("\r\n")}\r\n`;
}

export function toJsonl(rows: unknown[]): string {
  if (rows.length === 0) return "";
  return `${rows.map((r) => JSON.stringify(normalizeValue(r))).join("\n")}\n`;
}

export function serializeRows(rows: unknown[], format: ExportFormat): string {
  return format === "csv" ? toCsv(rows) : toJsonl(rows);
}

/* ---------- Paging ---------- */

/** Walk `nextOffset` until the backend reports no further page. */
export async function fetchAllPages<T>(
  fetchPage: (offset: number, limit: number) => Promise<PageOf<T>>,
  onProgress?: (loaded: number, total: number) => void,
): Promise<T[]> {
  const all: T[] = [];
  let offset = 0;
  for (;;) {
    const page = await fetchPage(offset, EXPORT_PAGE_SIZE);
    all.push(...page.items);
    onProgress?.(all.length, Number(page.total));
    if (page.nextOffset === undefined || page.items.length === 0) break;
    const next = Number(page.nextOffset);
    if (next <= offset) break;
    offset = next;
  }
  return all;
}

/* ---------- Downloads ---------- */

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function downloadText(
  text: string,
  filename: string,
  format: ExportFormat,
): void {
  const type =
    format === "csv"
      ? "text/csv;charset=utf-8"
      : "application/x-ndjson;charset=utf-8";
  downloadBlob(new Blob([text], { type }), filename);
}

/** yyyymmdd-hhmm in local time, used in file names. */
export function fileStamp(date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}`;
}

/* ---------- Dependency-free ZIP writer (stored, UTF-8 names) ---------- */

export interface ZipEntry {
  path: string;
  content: string;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { time: number; day: number } {
  return {
    time:
      (date.getHours() << 11) |
      (date.getMinutes() << 5) |
      Math.floor(date.getSeconds() / 2),
    day:
      (Math.max(date.getFullYear() - 1980, 0) << 9) |
      ((date.getMonth() + 1) << 5) |
      date.getDate(),
  };
}

interface PreparedEntry {
  name: Uint8Array;
  data: Uint8Array;
  crc: number;
  offset: number;
}

export function createZip(entries: ZipEntry[], date = new Date()): Blob {
  const encoder = new TextEncoder();
  const { time, day } = dosDateTime(date);
  const prepared: PreparedEntry[] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.path);
    const data = encoder.encode(entry.content);
    prepared.push({ name, data, crc: crc32(data), offset });
    offset += 30 + name.length + data.length;
  }
  const centralSize = prepared.reduce((sum, p) => sum + 46 + p.name.length, 0);
  const total = offset + centralSize + 22;
  const buffer = new Uint8Array(total);
  const view = new DataView(buffer.buffer);
  let pos = 0;

  for (const p of prepared) {
    view.setUint32(pos, 0x04034b50, true);
    view.setUint16(pos + 4, 20, true);
    view.setUint16(pos + 6, 0x0800, true);
    view.setUint16(pos + 8, 0, true);
    view.setUint16(pos + 10, time, true);
    view.setUint16(pos + 12, day, true);
    view.setUint32(pos + 14, p.crc, true);
    view.setUint32(pos + 18, p.data.length, true);
    view.setUint32(pos + 22, p.data.length, true);
    view.setUint16(pos + 26, p.name.length, true);
    view.setUint16(pos + 28, 0, true);
    buffer.set(p.name, pos + 30);
    buffer.set(p.data, pos + 30 + p.name.length);
    pos += 30 + p.name.length + p.data.length;
  }

  const centralStart = pos;
  for (const p of prepared) {
    view.setUint32(pos, 0x02014b50, true);
    view.setUint16(pos + 4, 20, true);
    view.setUint16(pos + 6, 20, true);
    view.setUint16(pos + 8, 0x0800, true);
    view.setUint16(pos + 10, 0, true);
    view.setUint16(pos + 12, time, true);
    view.setUint16(pos + 14, day, true);
    view.setUint32(pos + 16, p.crc, true);
    view.setUint32(pos + 20, p.data.length, true);
    view.setUint32(pos + 24, p.data.length, true);
    view.setUint16(pos + 28, p.name.length, true);
    view.setUint16(pos + 30, 0, true);
    view.setUint16(pos + 32, 0, true);
    view.setUint16(pos + 34, 0, true);
    view.setUint16(pos + 36, 0, true);
    view.setUint32(pos + 38, 0, true);
    view.setUint32(pos + 42, p.offset, true);
    buffer.set(p.name, pos + 46);
    pos += 46 + p.name.length;
  }

  view.setUint32(pos, 0x06054b50, true);
  view.setUint16(pos + 4, 0, true);
  view.setUint16(pos + 6, 0, true);
  view.setUint16(pos + 8, prepared.length, true);
  view.setUint16(pos + 10, prepared.length, true);
  view.setUint32(pos + 12, centralSize, true);
  view.setUint32(pos + 16, centralStart, true);
  view.setUint16(pos + 20, 0, true);
  return new Blob([buffer], { type: "application/zip" });
}
