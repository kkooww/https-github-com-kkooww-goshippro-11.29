import type { ExceptionItem } from "@/backend";
import { Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { useCurrentRole } from "@/hooks/useAccess";
import { useExceptions, useResolveException } from "@/hooks/useWorkflow";
import { errorText } from "@/lib/format";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AddExceptionDialog } from "./AddExceptionDialog";
import {
  type ExceptionFilterState,
  ExceptionFilters,
} from "./ExceptionFilters";
import { ExceptionTable } from "./ExceptionTable";
import { ResolveDialog } from "./ResolveDialog";

const PAGE_STEP = 100;

function matches(item: ExceptionItem, f: ExceptionFilterState): boolean {
  if (f.kind !== "all" && item.kind !== f.kind) return false;
  if (f.blocking === "blocking" && !item.blocking) return false;
  if (f.blocking === "nonBlocking" && item.blocking) return false;
  if (f.handled === "open" && item.handled) return false;
  if (f.handled === "handled" && !item.handled) return false;
  return true;
}

export function ExceptionsTab() {
  const [limit, setLimit] = useState(PAGE_STEP);
  const [filters, setFilters] = useState<ExceptionFilterState>({
    kind: "all",
    blocking: "all",
    handled: "open",
  });
  const [adding, setAdding] = useState(false);
  const [resolving, setResolving] = useState<ExceptionItem | null>(null);
  const [reopeningId, setReopeningId] = useState<bigint | null>(null);

  const query = useExceptions({ offset: 0, limit });
  const resolve = useResolveException();
  const { role } = useCurrentRole();
  const canAct = role !== null;

  const reopen = (item: ExceptionItem) => {
    setReopeningId(item.id);
    resolve.mutate(
      {
        id: item.id,
        resolution: item.resolution ?? "",
        handled: false,
      },
      {
        onSuccess: () => toast.success(`异常 #${String(item.id)} 已重新打开`),
        onError: (error) => toast.error(errorText(error)),
        onSettled: () => setReopeningId(null),
      },
    );
  };

  return (
    <div className="space-y-3">
      <Panel
        title="冲突与缺失清单"
        actions={
          <Button
            type="button"
            size="sm"
            onClick={() => setAdding(true)}
            disabled={!canAct}
            data-ocid="exceptions.open_add_button"
          >
            <Plus className="size-4" aria-hidden="true" />
            登记异常
          </Button>
        }
      >
        <div className="border-b px-4 py-2.5">
          <ExceptionFilters value={filters} onChange={setFilters} />
        </div>
        <QueryBoundary
          query={query}
          isEmpty={(page) => page.items.length === 0}
          emptyTitle="暂无冲突或缺失项"
          emptyDescription="发现互相矛盾的说法或缺失的关键信息时,在此登记并交由人工处理。"
        >
          {(page) => {
            const visible = page.items.filter((item) => matches(item, filters));
            return (
              <div>
                <div className="flex items-center justify-between px-4 py-2 text-xs text-muted-foreground">
                  <span data-ocid="exceptions.count">
                    共 {String(page.total)} 项,当前显示 {visible.length} 项
                  </span>
                  <span>冲突项不会按多数陈述自动裁定,需人工写明处理结果</span>
                </div>
                {visible.length === 0 ? (
                  <p
                    className="px-4 py-10 text-center text-sm text-muted-foreground"
                    data-ocid="exceptions.filtered_empty_state"
                  >
                    没有符合当前筛选条件的项目,可调整上方筛选。
                  </p>
                ) : (
                  <ExceptionTable
                    items={visible}
                    canAct={canAct}
                    onResolve={setResolving}
                    onReopen={reopen}
                    reopeningId={reopeningId}
                  />
                )}
                {page.nextOffset !== undefined && (
                  <div className="flex justify-center border-t p-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setLimit((l) => l + PAGE_STEP)}
                      data-ocid="exceptions.pagination_next"
                    >
                      加载更多
                    </Button>
                  </div>
                )}
              </div>
            );
          }}
        </QueryBoundary>
      </Panel>
      <AddExceptionDialog open={adding} onOpenChange={setAdding} />
      <ResolveDialog item={resolving} onClose={() => setResolving(null)} />
    </div>
  );
}
