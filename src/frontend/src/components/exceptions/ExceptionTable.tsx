import type { ExceptionItem } from "@/backend";
import { ExceptionKindBadge, ToneBadge } from "@/components/Badges";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { COMMON_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { EvidenceSide } from "./EvidenceSide";
import { splitScope } from "./exceptionText";

export function ExceptionTable({
  items,
  canAct,
  onResolve,
  onReopen,
  reopeningId,
}: {
  items: ExceptionItem[];
  canAct: boolean;
  onResolve: (item: ExceptionItem) => void;
  onReopen: (item: ExceptionItem) => void;
  reopeningId: bigint | null;
}) {
  return (
    <div className="overflow-x-auto">
      <table
        className="table-dense w-full min-w-[1180px] border-collapse"
        data-ocid="exceptions.table"
      >
        <thead>
          <tr>
            <th className="w-12">编号</th>
            <th className="w-28">类型 / 阻断</th>
            <th className="w-64">说明与生效范围</th>
            <th className="w-64">甲方陈述与证据</th>
            <th className="w-64">乙方陈述与证据</th>
            <th className="w-24">负责人</th>
            <th className="w-56">处理结果</th>
            <th className="w-24">操作</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => {
            const { scope, body } = splitScope(item.description);
            const owner = item.owner?.trim();
            return (
              <tr
                key={String(item.id)}
                data-ocid={`exceptions.row.${index + 1}`}
                className={cn(
                  item.blocking && !item.handled && "rail-high",
                  item.handled && "opacity-80",
                )}
              >
                <td className="font-mono text-xs text-muted-foreground">
                  #{String(item.id)}
                </td>
                <td>
                  <div className="flex flex-col items-start gap-1">
                    <ExceptionKindBadge kind={item.kind} />
                    {item.blocking ? (
                      <ToneBadge tone="escalated">阻断</ToneBadge>
                    ) : (
                      <ToneBadge tone="expired">非阻断</ToneBadge>
                    )}
                  </div>
                </td>
                <td className="min-w-0">
                  <p className="whitespace-pre-wrap break-words">{body}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    生效范围:{scope ?? "未限定"}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDateTime(item.createdAt)}
                  </p>
                </td>
                <td>
                  <EvidenceSide
                    statement={item.sideA}
                    evidence={item.evidenceA}
                  />
                </td>
                <td>
                  <EvidenceSide
                    statement={item.sideB}
                    evidence={item.evidenceB}
                  />
                </td>
                <td className="break-words">
                  {owner || (
                    <span className="text-muted-foreground">待指定</span>
                  )}
                </td>
                <td className="min-w-0">
                  {item.handled ? (
                    <div className="space-y-1">
                      <ToneBadge tone="approved">已处理</ToneBadge>
                      <p className="whitespace-pre-wrap break-words">
                        {item.resolution?.trim() || COMMON_LABEL.noValue}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <ToneBadge tone="pending">待人工处理</ToneBadge>
                      {item.resolution?.trim() && (
                        <p className="whitespace-pre-wrap break-words text-muted-foreground">
                          {item.resolution}
                        </p>
                      )}
                    </div>
                  )}
                </td>
                <td>
                  {item.handled ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={!canAct || reopeningId === item.id}
                      data-ocid={`exceptions.reopen_button.${index + 1}`}
                      onClick={() => onReopen(item)}
                    >
                      重新打开
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!canAct}
                      data-ocid={`exceptions.resolve_button.${index + 1}`}
                      onClick={() => onResolve(item)}
                    >
                      标记已处理
                    </Button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
