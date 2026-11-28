import type { GroupCoverage } from "@/backend";
import { ToneBadge } from "@/components/Badges";
import { Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { useCoverageReport } from "@/hooks/useUpload";
import { formatCount, formatDateTime } from "@/lib/format";
import { AlertTriangle } from "lucide-react";
import { useId, useState } from "react";

const TH =
  "sticky top-0 z-10 whitespace-nowrap border-b bg-muted px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const TD = "border-b px-3 py-2 text-sm";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-background px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function GroupsTable({ groups }: { groups: GroupCoverage[] }) {
  const [onlySilent, setOnlySilent] = useState(false);
  const switchId = useId();
  const shown = onlySilent
    ? groups.filter((group) => group.messageCount === 0n)
    : groups;
  return (
    <div>
      <div className="flex items-center gap-2 border-b px-4 py-2">
        <Switch
          id={switchId}
          checked={onlySilent}
          onCheckedChange={setOnlySilent}
          data-ocid="upload.silent_groups_switch"
        />
        <label htmlFor={switchId} className="text-sm">
          只看没有消息的群
        </label>
        <span className="ml-auto text-xs text-muted-foreground">
          显示 {formatCount(shown.length)} / {formatCount(groups.length)} 个群
        </span>
      </div>
      {shown.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          没有符合条件的群
        </p>
      ) : (
        <div className="max-h-96 overflow-auto">
          <table
            data-ocid="upload.coverage_table"
            className="w-full min-w-[44rem] border-separate border-spacing-0"
          >
            <thead>
              <tr>
                <th className={TH}>群(脱敏编号)</th>
                <th className={`${TH} text-right`}>消息数</th>
                <th className={TH}>最早消息</th>
                <th className={TH}>最近消息</th>
                <th className={TH}>采集状态</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((group, index) => (
                <tr
                  key={group.groupRef}
                  data-ocid={`upload.coverage_row.${index + 1}`}
                >
                  <td className={`${TD} font-mono text-xs`}>
                    {group.groupRef}
                  </td>
                  <td className={`${TD} text-right tabular-nums`}>
                    {formatCount(group.messageCount)}
                  </td>
                  <td className={`${TD} whitespace-nowrap tabular-nums`}>
                    {formatDateTime(group.firstAt)}
                  </td>
                  <td className={`${TD} whitespace-nowrap tabular-nums`}>
                    {formatDateTime(group.lastAt)}
                  </td>
                  <td className={TD}>
                    {group.messageCount === 0n ? (
                      <ToneBadge tone="mid">无消息</ToneBadge>
                    ) : (
                      <ToneBadge tone="approved">有消息</ToneBadge>
                    )}
                    <span className="ml-2 text-xs text-muted-foreground">
                      {group.collectionStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function CoveragePanel() {
  const query = useCoverageReport();
  return (
    <Panel title="覆盖报告" bodyClassName="p-0" className="overflow-hidden">
      <QueryBoundary query={query}>
        {(report) => (
          <div data-ocid="upload.coverage_report">
            <div className="grid gap-2 p-4 sm:grid-cols-3">
              <Stat
                label="有消息的群"
                value={formatCount(report.groupsWithMessages)}
              />
              <Stat
                label="没有消息的群"
                value={formatCount(report.groupsWithoutMessages)}
              />
              <div className="rounded-md border bg-background px-3 py-2">
                <p className="text-xs text-muted-foreground">历史完整性</p>
                <p className="mt-1 text-sm font-medium">
                  {report.historyCompletenessUnknown
                    ? "未知,不据此认定全历史完整"
                    : "已确认"}
                </p>
              </div>
            </div>
            <p className="px-4 pb-3 text-sm">
              <span className="text-muted-foreground">采集状态:</span>
              {report.collectionStatus}
            </p>
            {report.staleHiddenSnapshot && (
              <div className="px-4 pb-3">
                <Alert data-ocid="upload.stale_snapshot_warning">
                  <AlertTriangle className="size-4" aria-hidden="true" />
                  <AlertTitle>隐藏的群客户页签是过期快照</AlertTitle>
                  <AlertDescription>
                    该页签只能作为线索,不能当作现行事实,使用前需人工核对。
                  </AlertDescription>
                </Alert>
              </div>
            )}
            <div
              className="border-t px-4 py-3"
              data-ocid="upload.missing_items"
            >
              <h3 className="text-sm font-semibold">缺失项</h3>
              {report.missingItems.length === 0 ? (
                <p className="mt-1 text-sm text-muted-foreground">暂无缺失项</p>
              ) : (
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                  {report.missingItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border-t">
              {report.groups.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                  还没有群覆盖数据,上传聊天消息和群清单页签后显示。
                </p>
              ) : (
                <GroupsTable groups={report.groups} />
              )}
            </div>
          </div>
        )}
      </QueryBoundary>
    </Panel>
  );
}
