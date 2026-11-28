import { Panel } from "@/components/PageHeader";
import { EmptyState } from "@/components/StateViews";
import { formatCount } from "@/lib/format";
import { CheckCircle2, CircleAlert } from "lucide-react";

export function MissingItemsPanel({ items }: { items: string[] }) {
  return (
    <Panel
      title="缺失项"
      actions={
        <span className="text-xs text-muted-foreground tabular-nums">
          共 {formatCount(items.length)}
        </span>
      }
    >
      {items.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="size-5" aria-hidden="true" />}
          title="目前没有缺失项"
          description="覆盖报告未发现需要补充的数据。"
          className="py-8"
        />
      ) : (
        <ul data-ocid="overview.missing.list" className="divide-y">
          {items.map((text, index) => (
            <li
              key={text}
              data-ocid={`overview.missing.item.${index + 1}`}
              className="flex items-start gap-2 px-4 py-2 text-sm"
            >
              <CircleAlert
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="min-w-0 break-words">{text}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
