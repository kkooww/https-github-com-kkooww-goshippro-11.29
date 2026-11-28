import type { PluginPack } from "@/lib/pluginTypes";

interface SummaryItem {
  key: string;
  label: string;
  value: string;
  hint?: string;
}

export function formatPackTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString("zh-CN");
}

/** Count tiles describing what the next export contains. */
export function PackSummary({
  pack,
  optionCount,
  changedCount,
}: {
  pack: PluginPack;
  optionCount: number;
  /** undefined while the last export is still loading. */
  changedCount: number | undefined;
}) {
  const items: SummaryItem[] = [
    { key: "version", label: "知识包版本", value: pack.packVersion },
    {
      key: "generated",
      label: "生成时间",
      value: formatPackTime(pack.generatedAt),
    },
    { key: "groups", label: "已对应的群", value: String(pack.groups.length) },
    {
      key: "scenarios",
      label: "场景数",
      value: String(pack.scenarios.length),
    },
    { key: "options", label: "已批准选项", value: String(optionCount) },
    {
      key: "escalate",
      label: "必须转人工主题",
      value: String(pack.mustEscalate.length),
    },
    {
      key: "changed",
      label: "相比上次导出新增/变更",
      value: changedCount === undefined ? "…" : String(changedCount),
      hint: "已批准选项",
    },
  ];

  return (
    <dl
      data-ocid="plugin.summary"
      className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
    >
      {items.map((item) => (
        <div
          key={item.key}
          className="min-w-0 rounded-md border bg-muted/40 px-3 py-2"
        >
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="mt-0.5 break-words font-display text-base font-semibold tabular-nums">
            {item.value}
          </dd>
          {item.hint && (
            <p className="text-xs text-muted-foreground">{item.hint}</p>
          )}
        </div>
      ))}
    </dl>
  );
}
