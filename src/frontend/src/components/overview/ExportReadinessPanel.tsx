import type { Deliverable } from "@/backend";
import { Panel } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { formatCount } from "@/lib/format";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Circle, PackageOpen } from "lucide-react";
import { isExportable } from "./deliverableLinks";

export function ExportReadinessPanel({ items }: { items: Deliverable[] }) {
  const ready = items.filter(isExportable);
  return (
    <Panel
      title="可导出的成果"
      actions={
        <Button
          asChild
          size="sm"
          variant="outline"
          className="h-7 gap-1 px-2 text-xs"
        >
          <Link to="/export" data-ocid="overview.export.link">
            <PackageOpen className="size-3.5" aria-hidden="true" />
            前往导出
          </Link>
        </Button>
      }
    >
      <div className="space-y-2 px-4 py-3">
        <p className="text-sm">
          已有{" "}
          <span className="font-mono font-semibold tabular-nums">
            {formatCount(ready.length)}
          </span>{" "}
          / {formatCount(items.length)}{" "}
          项成果可以导出。半成品也可随时导出交接包。
        </p>
        <ul data-ocid="overview.export.list" className="space-y-1">
          {items.map((item, index) => {
            const ok = isExportable(item);
            return (
              <li
                key={item.name}
                data-ocid={`overview.export.item.${index + 1}`}
                className="flex items-center gap-2 text-sm"
              >
                {ok ? (
                  <CheckCircle2
                    className="size-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={ok ? "truncate" : "truncate text-muted-foreground"}
                >
                  {item.name}
                </span>
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                  {ok ? "可导出" : "暂无内容"}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </Panel>
  );
}
