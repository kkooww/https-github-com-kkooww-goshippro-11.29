import type { ApiError } from "@/backend";

/** Application roles: the backend `admin` is 管理员, every approved non-admin is 审核员. */
export type AppRole = "admin" | "reviewer";

/** Any backend page of items (structurally matches Page, Page_1 … Page_11). */
export interface PageOf<T> {
  total: bigint;
  nextOffset?: bigint;
  items: Array<T>;
}

/** Zero-based offset and page size used by every paged list hook. */
export interface PageParams {
  offset: number;
  limit: number;
}

/** Shape shared by every backend `Result`/`Result_n` returning an ApiError. */
export type ApiResult<T> =
  | { __kind__: "ok"; ok: T }
  | { __kind__: "err"; err: ApiError };

export interface NavItem {
  path: string;
  label: string;
  description: string;
  adminOnly?: boolean;
}

export interface DateRangeText {
  start: string;
  end: string;
}

export const DEFAULT_PAGE_SIZE = 20;
