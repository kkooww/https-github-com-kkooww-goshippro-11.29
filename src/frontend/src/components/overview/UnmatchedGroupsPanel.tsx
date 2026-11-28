import { Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { useUnmatchedGroups } from "@/hooks/useKnowledge";
import { formatCount, formatDate } from "@/lib/format";

export function UnmatchedGroupsPanel() {
  const query = useUnmatchedGroups();
  const count = query.data?.length;
  return (
    <Panel
      title="待核群清单"
      actions={
        count !== undefined && (
          <span className="text-xs text-muted-foreground tabular-nums">
            共 {formatCount(count)} 个
          </span>
        )
      }
    >
      <div data-ocid="overview.unmatched.panel">
        <QueryBoundary
          query={query}
          rows={3}
          isEmpty={(groups) => groups.length === 0}
          emptyTitle="没有待核的群"
          emptyDescription="所有群都已在客户台账中匹配,且发言人均已核实。"
        >
          {(groups) => (
            <div className="overflow-x-auto">
              <table
                data-ocid="overview.unmatched.table"
                className="w-full min-w-[40rem] text-sm"
              >
                <caption className="sr-only">未匹配或未核实的群</caption>
                <thead className="bg-muted text-left text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-2 font-medium">
                      群引用
                    </th>
                    <th scope="col" className="px-4 py-2 font-medium">
                      原因
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2 text-right font-medium"
                    >
                      消息数
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2 text-right font-medium"
                    >
                      未核实发言人
                    </th>
                    <th scope="col" className="px-4 py-2 font-medium">
                      时间范围
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {groups.map((g, index) => (
                    <tr
                      key={g.groupRef}
                      data-ocid={`overview.unmatched.row.${index + 1}`}
                      className="align-top hover:bg-muted/50"
                    >
                      <td className="break-all px-4 py-2 font-mono text-xs">
                        {g.groupRef}
                      </td>
                      <td className="px-4 py-2">
                        {g.reason}
                        {!g.customerMatched && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            (未匹配客户)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums">
                        {formatCount(g.messageCount)}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums">
                        {formatCount(g.unverifiedSenders)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 tabular-nums">
                        {formatDate(g.firstAt)} 至 {formatDate(g.lastAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </QueryBoundary>
      </div>
    </Panel>
  );
}
