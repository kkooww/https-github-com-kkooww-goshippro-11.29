import type { Case, CaseStatus, ReviewState, RiskLevel } from "@/backend";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CASE_STATUS_LABEL,
  REVIEW_STATE_LABEL,
  RISK_LABEL,
} from "@/lib/labels";
import { Search, X } from "lucide-react";

export const ALL = "all";

export interface CaseFilterState {
  status: CaseStatus | typeof ALL;
  risk: RiskLevel | typeof ALL;
  review: ReviewState | typeof ALL;
  topic: string;
  scope: string;
  keyword: string;
}

export const DEFAULT_FILTERS: CaseFilterState = {
  status: ALL,
  risk: ALL,
  review: ALL,
  topic: ALL,
  scope: ALL,
  keyword: "",
};

export function applyFilters(cases: Case[], f: CaseFilterState): Case[] {
  const kw = f.keyword.trim().toLowerCase();
  return cases.filter(
    (c) =>
      (f.status === ALL || c.status === f.status) &&
      (f.risk === ALL || c.risk === f.risk) &&
      (f.review === ALL || c.reviewState === f.review) &&
      (f.topic === ALL || c.topic === f.topic) &&
      (f.scope === ALL || c.customerScope === f.scope) &&
      (kw === "" ||
        c.topic.toLowerCase().includes(kw) ||
        c.customerIntent.toLowerCase().includes(kw) ||
        c.tags.some((t) => t.toLowerCase().includes(kw))),
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  ocid,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  ocid: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
      <label htmlFor={ocid}>{label}</label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          size="sm"
          id={ocid}
          className="h-8 w-full min-w-28 text-sm text-foreground"
          data-ocid={ocid}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>全部</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

const toOptions = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((k) => ({ value: k, label: labels[k] }));

const distinct = (values: string[]) =>
  Array.from(new Set(values.filter((v) => v.length > 0))).map((v) => ({
    value: v,
    label: v,
  }));

export function CaseFilters({
  cases,
  filters,
  onChange,
}: {
  cases: Case[];
  filters: CaseFilterState;
  onChange: (next: CaseFilterState) => void;
}) {
  const set = <K extends keyof CaseFilterState>(
    key: K,
    value: CaseFilterState[K],
  ) => onChange({ ...filters, [key]: value });
  const dirty = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
  return (
    <div
      className="grid gap-3 border-b p-3 sm:grid-cols-3 lg:grid-cols-7"
      data-ocid="cases.filters"
    >
      <FilterSelect
        label="状态"
        ocid="cases.filter.status"
        value={filters.status}
        onChange={(v) => set("status", v as CaseStatus)}
        options={toOptions(CASE_STATUS_LABEL)}
      />
      <FilterSelect
        label="风险"
        ocid="cases.filter.risk"
        value={filters.risk}
        onChange={(v) => set("risk", v as RiskLevel)}
        options={toOptions(RISK_LABEL)}
      />
      <FilterSelect
        label="审核状态"
        ocid="cases.filter.review"
        value={filters.review}
        onChange={(v) => set("review", v as ReviewState)}
        options={toOptions(REVIEW_STATE_LABEL)}
      />
      <FilterSelect
        label="主题"
        ocid="cases.filter.topic"
        value={filters.topic}
        onChange={(v) => set("topic", v)}
        options={distinct(cases.map((c) => c.topic))}
      />
      <FilterSelect
        label="客户范围"
        ocid="cases.filter.scope"
        value={filters.scope}
        onChange={(v) => set("scope", v)}
        options={distinct(cases.map((c) => c.customerScope))}
      />
      <div className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground sm:col-span-2 lg:col-span-1">
        <label htmlFor="cases-keyword">关键词</label>
        <span className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="cases-keyword"
            value={filters.keyword}
            onChange={(e) => set("keyword", e.target.value)}
            placeholder="主题、诉求、标签"
            className="h-8 pl-7 text-sm"
            data-ocid="cases.search_input"
          />
        </span>
      </div>
      <div className="flex items-end">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!dirty}
          onClick={() => onChange(DEFAULT_FILTERS)}
          data-ocid="cases.filter.reset_button"
        >
          <X className="size-3.5" aria-hidden="true" />
          清除筛选
        </Button>
      </div>
    </div>
  );
}
