import type { Deliverable } from "@/backend";
import { ToneBadge } from "@/components/Badges";
import { Panel } from "@/components/PageHeader";
import { EmptyState } from "@/components/StateViews";
import { Progress } from "@/components/ui/progress";
import { Link } from "@tanstack/react-router";
import {
  deliverablePath,
  deliverablePct,
  isExportable,
} from "./deliverableLinks";

export function DeliverablesPanel({ items }: { items: Deliverable[] }) {
  return (
    <Panel title="五项成果进度">
      {items.length === 0 ? (
        <EmptyState
          title="尚无成果进度"
          description="数据字典、案例库、规则与模板等成果产生后会在此显示。"
        />
      ) : (
        <ul data-ocid="overview.deliverables.list" className="divide-y">
          {items.map((item, index) => {
            const pct = deliverablePct(item);
            return (
              <li
                key={item.name}
                data-ocid={`overview.deliverables.item.${index + 1}`}
                className="space-y-1.5 px-4 py-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <Link
                    to={deliverablePath(item)}
                    data-ocid={`overview.deliverables.link.${index + 1}`}
                    className="min-w-0 truncate text-sm font-medium hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {item.name}
                  </Link>
                  <span className="shrink-0 font-mono text-sm tabular-nums">
                    {pct}%
                  </span>
                </div>
                <Progress
                  value={pct}
                  aria-label={`${item.name}完成度`}
                  className="h-1.5"
                />
                {item.detail && (
                  <p className="break-words text-xs text-muted-foreground">
                    {item.detail}
                  </p>
                )}
                <ToneBadge tone={isExportable(item) ? "approved" : "expired"}>
                  {isExportable(item) ? "已可导出" : "暂无可导出内容"}
                </ToneBadge>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
