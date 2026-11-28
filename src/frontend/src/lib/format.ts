import type { ApiError } from "@/backend";
import type { ApiResult } from "./types";

/** Backend timestamps are nanosecond bigints; convert before any Date operation. */
export function timestampToDate(timestamp: bigint): Date | null {
  const date = new Date(Number(timestamp / 1_000_000n));
  return Number.isNaN(date.getTime()) ? null : date;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function formatDate(timestamp: bigint | undefined | null): string {
  if (timestamp === undefined || timestamp === null) return "—";
  const d = timestampToDate(timestamp);
  if (!d) return "—";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatDateTime(timestamp: bigint | undefined | null): string {
  if (timestamp === undefined || timestamp === null) return "—";
  const d = timestampToDate(timestamp);
  if (!d) return "—";
  return `${formatDate(timestamp)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Date input value (yyyy-mm-dd) to backend nanosecond timestamp, or undefined when empty. */
export function dateInputToTimestamp(value: string): bigint | undefined {
  if (!value) return undefined;
  const ms = new Date(`${value}T00:00:00`).getTime();
  if (Number.isNaN(ms)) return undefined;
  return BigInt(ms) * 1_000_000n;
}

export function timestampToDateInput(
  timestamp: bigint | undefined | null,
): string {
  return timestamp === undefined || timestamp === null
    ? ""
    : formatDate(timestamp).replace("—", "");
}

export function nowTimestamp(): bigint {
  return BigInt(Date.now()) * 1_000_000n;
}

export function formatCount(value: bigint | number): string {
  return Number(value).toLocaleString("zh-CN");
}

/** Basis points (1/100 of a percent) to "xx.x%". */
export function formatBasisPoints(bp: bigint): string {
  return `${(Number(bp) / 100).toFixed(1)}%`;
}

export function shortPrincipal(text: string): string {
  return text.length > 14 ? `${text.slice(0, 5)}…${text.slice(-4)}` : text;
}

export function apiErrorMessage(error: ApiError): string {
  switch (error.__kind__) {
    case "conflict":
      return `操作冲突:${error.conflict}`;
    case "invalid":
      return `输入无效:${error.invalid}`;
    case "notFound":
      return "未找到对应记录";
    case "unauthorized":
      return "没有执行该操作的权限";
  }
}

/** Convert a backend Result into its value or a Chinese Error. */
export function unwrap<T>(result: ApiResult<T>): T {
  if (result.__kind__ === "ok") return result.ok;
  throw new Error(apiErrorMessage(result.err));
}

export function errorText(error: unknown): string {
  if (error instanceof Error) {
    const msg = error.message;
    if (/Unauthorized|unauthorized/.test(msg)) return "没有执行该操作的权限";
    return msg;
  }
  return "发生未知错误,请稍后重试";
}
