import { ShadowOutcomeBadge } from "@/components/Badges";
import { Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useShadowRecords } from "@/hooks/useWorkflow";
import { formatDateTime } from "@/lib/format";
import { SHADOW_LABEL_LABEL } from "@/lib/labels";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { ShadowLabelButtons } from "./ShadowLabelButtons";

const PAGE_SIZE = 15;

export function ShadowHistory() {
  const [offset, setOffset] = useState(0);
  const query = useShadowRecords({ offset, limit: PAGE_SIZE });
  const total = query.data ? Number(query.data.total) : 0;

  return (
    <Panel
      title="影子记录"
      actions={
        <span className="text-xs text-muted-foreground">共 {total} 条</span>
      }
    >
      <QueryBoundary
        query={query}
        isEmpty={(d) => d.items.length === 0}
        emptyTitle="还没有影子记录"
        emptyDescription="生成第一条影子回复后,记录会出现在这里。"
      >
        {(page) => (
          <>
            <Table data-ocid="shadow.history.table">
              <TableHeader className="sticky top-0 bg-muted/60">
                <TableRow>
                  <TableHead className="w-36">时间</TableHead>
                  <TableHead className="w-32">客户范围</TableHead>
                  <TableHead>客户消息</TableHead>
                  <TableHead className="w-24">结果</TableHead>
                  <TableHead className="w-24">人工标注</TableHead>
                  <TableHead className="w-64">标注</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {page.items.map((rec, i) => (
                  <TableRow
                    key={rec.id.toString()}
                    data-ocid={`shadow.history.row.${offset + i + 1}`}
                  >
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDateTime(rec.createdAt)}
                    </TableCell>
                    <TableCell className="max-w-32 truncate text-sm">
                      {rec.customerScope || "—"}
                    </TableCell>
                    <TableCell className="max-w-md">
                      <p className="line-clamp-2 break-words text-sm">
                        {rec.customerMessage}
                      </p>
                    </TableCell>
                    <TableCell>
                      <ShadowOutcomeBadge outcome={rec.result.outcome} />
                    </TableCell>
                    <TableCell className="text-sm">
                      {rec.humanLabel
                        ? SHADOW_LABEL_LABEL[rec.humanLabel]
                        : "未标注"}
                    </TableCell>
                    <TableCell>
                      <ShadowLabelButtons
                        recordId={rec.id}
                        current={rec.humanLabel}
                        index={offset + i + 1}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex items-center justify-between border-t px-4 py-2">
              <span className="text-xs text-muted-foreground">
                第 {offset + 1}–{offset + page.items.length} 条
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-ocid="shadow.history.pagination_prev"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  上一页
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-ocid="shadow.history.pagination_next"
                  disabled={page.nextOffset === undefined}
                  onClick={() => {
                    if (page.nextOffset !== undefined)
                      setOffset(Number(page.nextOffset));
                  }}
                >
                  下一页
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </>
        )}
      </QueryBoundary>
    </Panel>
  );
}
