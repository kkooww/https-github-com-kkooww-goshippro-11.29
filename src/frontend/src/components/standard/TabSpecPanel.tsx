import { FieldRequirement, type TabStandard } from "@/backend";
import { Panel } from "@/components/PageHeader";
import type { ReactNode } from "react";
import { FieldSpecTable } from "./FieldSpecTable";

function Rule({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm">{children}</dd>
    </div>
  );
}

function ChipRow({ items }: { items: string[] }) {
  if (items.length === 0)
    return <span className="text-muted-foreground">—</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {items.map((item) => (
        <span key={item} className="chip-alias">
          {item}
        </span>
      ))}
    </span>
  );
}

/** Rules and fields specification for one tab type. */
export function TabSpecPanel({
  tab,
  tabNumber,
}: {
  tab: TabStandard;
  tabNumber: number;
}) {
  const required = tab.fields.filter(
    (f) => f.requirement === FieldRequirement.required,
  ).length;

  return (
    <div className="space-y-4" data-ocid="read_standard.tab_detail.panel">
      <Panel bodyClassName="p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">
            <span className="num mr-2 text-muted-foreground">{tabNumber}.</span>
            {tab.tab}
          </h2>
          <span className="text-xs text-muted-foreground">
            <span className="num">{tab.fields.length}</span> 个标准字段 · 必填{" "}
            <span className="num">{required}</span>
          </span>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-foreground/85">
          {tab.purpose}
        </p>
        <dl className="mt-4 grid gap-x-6 gap-y-4 border-t pt-4 sm:grid-cols-2">
          <Rule label="识别方式 · 按表格名称">
            <ChipRow items={tab.recognitionByName} />
          </Rule>
          <Rule label="识别方式 · 按表头特征">
            <ChipRow items={tab.recognitionByHeader} />
          </Rule>
          <Rule label="表头行查找规则">{tab.headerRowRule || "—"}</Rule>
          <Rule label="主键">
            <span className="num">{tab.primaryKey || "—"}</span>
          </Rule>
          <Rule label="时间格式与时区">
            <span className="num">{tab.timeFormat || "—"}</span>
            <span className="mx-1.5 text-muted-foreground">·</span>
            <span className="num">{tab.timeZone || "—"}</span>
          </Rule>
          <Rule label="去重规则">{tab.dedupRule || "—"}</Rule>
        </dl>
      </Panel>
      <Panel title="字段规范" bodyClassName="p-0">
        <FieldSpecTable fields={tab.fields} tabNumber={tabNumber} />
      </Panel>
    </div>
  );
}
