import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Search, X } from "lucide-react";

const ALL = "__all__";

export function PlanFilters({
  q,
  topic,
  scope,
  topics,
  scopes,
  approvedOnly,
  onApprovedOnlyChange,
  onChange,
  onClear,
}: {
  q: string;
  topic?: string;
  scope?: string;
  topics: string[];
  scopes: string[];
  approvedOnly: boolean;
  onApprovedOnlyChange: (value: boolean) => void;
  onChange: (patch: { q?: string; topic?: string; scope?: string }) => void;
  onClear: () => void;
}) {
  const active = q !== "" || !!topic || !!scope || approvedOnly;
  return (
    <div
      data-ocid="plans.filters.panel"
      className="flex flex-col gap-2 rounded-lg border bg-card p-3 shadow-subtle md:flex-row md:items-center"
    >
      <div className="relative min-w-0 flex-1">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={q}
          onChange={(e) => onChange({ q: e.target.value })}
          placeholder="搜索主题、触发条件或回复内容"
          aria-label="关键词搜索"
          data-ocid="plans.search_input"
          className="pl-8"
        />
      </div>
      <Select
        value={topic ?? ALL}
        onValueChange={(v) => onChange({ topic: v === ALL ? undefined : v })}
      >
        <SelectTrigger
          aria-label="主题筛选"
          data-ocid="plans.topic.select"
          className="w-full md:w-48"
        >
          <SelectValue placeholder="全部主题" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>全部主题</SelectItem>
          {topics.map((t) => (
            <SelectItem key={t} value={t}>
              {t}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={scope ?? ALL}
        onValueChange={(v) => onChange({ scope: v === ALL ? undefined : v })}
      >
        <SelectTrigger
          aria-label="客户范围筛选"
          data-ocid="plans.scope.select"
          className="w-full md:w-48"
        >
          <SelectValue placeholder="全部客户范围" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>全部客户范围</SelectItem>
          {scopes.map((s) => (
            <SelectItem key={s} value={s}>
              {s}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex shrink-0 items-center gap-2">
        <Switch
          id="plans-approved-only"
          checked={approvedOnly}
          onCheckedChange={onApprovedOnlyChange}
          data-ocid="plans.approved_only.switch"
        />
        <Label
          htmlFor="plans-approved-only"
          className="cursor-pointer whitespace-nowrap text-sm"
        >
          只看已批准
        </Label>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={!active}
        onClick={onClear}
        data-ocid="plans.clear_filters_button"
      >
        <X className="size-4" aria-hidden="true" />
        清除筛选
      </Button>
    </div>
  );
}
