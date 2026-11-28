import type { UploadMode } from "@/backend";
import { UploadStatusBadge } from "@/components/Badges";
import { Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import {
  confirmedTabNames,
  useUploadSessions,
  useUploadedTabs,
} from "@/hooks/useUpload";
import { formatCount, formatDateTime } from "@/lib/format";
import { EXPECTED_FILE_COUNT } from "./tab-signatures";

const TH =
  "sticky top-0 z-10 whitespace-nowrap border-b bg-muted px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const TD = "border-b px-3 py-2 text-sm";

function modeText(mode: UploadMode): string {
  return mode.__kind__ === "full"
    ? "全量"
    : `增量(重叠 ${String(mode.incremental.overlapHours)} 小时)`;
}

export function UploadedTabsPanel() {
  const query = useUploadedTabs();
  const sessions = useUploadSessions();
  const confirmed = confirmedTabNames(query.data, sessions.data);
  const countText = !query.data
    ? ""
    : sessions.data
      ? `${confirmed.size} / ${EXPECTED_FILE_COUNT} 个页签已确认完成`
      : "正在核对上传状态…";
  return (
    <Panel
      title="已上传页签"
      actions={
        <span className="text-xs text-muted-foreground">{countText}</span>
      }
      bodyClassName="p-0"
      className="overflow-hidden"
    >
      <QueryBoundary
        query={query}
        rows={3}
        isEmpty={(data) => data.length === 0}
        emptyTitle="还没有上传任何页签"
        emptyDescription="管理员上传 CSV 后,已入库的页签会列在这里。"
      >
        {(tabs) => (
          <div className="max-h-72 overflow-auto">
            <table
              data-ocid="upload.tabs_table"
              className="w-full min-w-[36rem] border-separate border-spacing-0"
            >
              <thead>
                <tr>
                  <th className={TH}>页签</th>
                  <th className={`${TH} text-right`}>表头行</th>
                  <th className={`${TH} text-right`}>行数</th>
                  <th className={TH}>最近上传</th>
                </tr>
              </thead>
              <tbody>
                {tabs.map((tab, index) => (
                  <tr key={tab.tab} data-ocid={`upload.tab_row.${index + 1}`}>
                    <td className={`${TD} font-medium`}>
                      {tab.tab}
                      {sessions.data && !confirmed.has(tab.tab) && (
                        <span className="ml-2 text-xs font-normal text-destructive">
                          未完成
                        </span>
                      )}
                    </td>
                    <td className={`${TD} text-right tabular-nums`}>
                      第 {String(tab.headerRowIndex)} 行
                    </td>
                    <td className={`${TD} text-right tabular-nums`}>
                      {formatCount(tab.rowCount)}
                    </td>
                    <td className={`${TD} whitespace-nowrap tabular-nums`}>
                      {formatDateTime(tab.lastUploadedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryBoundary>
    </Panel>
  );
}

export function UploadSessionsPanel() {
  const query = useUploadSessions();
  return (
    <Panel title="上传记录" bodyClassName="p-0" className="overflow-hidden">
      <QueryBoundary
        query={query}
        rows={3}
        isEmpty={(data) => data.length === 0}
        emptyTitle="暂无上传记录"
        emptyDescription="每次上传都会生成一条记录,含新增行数和重复行数。"
      >
        {(sessions) => (
          <div className="max-h-72 overflow-auto">
            <table
              data-ocid="upload.sessions_table"
              className="w-full min-w-[52rem] border-separate border-spacing-0"
            >
              <thead>
                <tr>
                  <th className={TH}>文件</th>
                  <th className={TH}>页签</th>
                  <th className={TH}>方式</th>
                  <th className={TH}>状态</th>
                  <th className={`${TH} text-right`}>接收</th>
                  <th className={`${TH} text-right`}>新增</th>
                  <th className={`${TH} text-right`}>重复</th>
                  <th className={TH}>开始时间</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session, index) => (
                  <tr
                    key={String(session.id)}
                    data-ocid={`upload.session_row.${index + 1}`}
                  >
                    <td className={`${TD} max-w-56 break-all`}>
                      {session.fileName}
                    </td>
                    <td className={TD}>{session.tab}</td>
                    <td className={`${TD} whitespace-nowrap`}>
                      {modeText(session.mode)}
                    </td>
                    <td className={TD}>
                      <UploadStatusBadge status={session.status} />
                    </td>
                    <td className={`${TD} text-right tabular-nums`}>
                      {formatCount(session.rowsReceived)}
                    </td>
                    <td className={`${TD} text-right tabular-nums`}>
                      {formatCount(session.rowsAdded)}
                    </td>
                    <td className={`${TD} text-right tabular-nums`}>
                      {formatCount(session.rowsDuplicate)}
                    </td>
                    <td className={`${TD} whitespace-nowrap tabular-nums`}>
                      {formatDateTime(session.startedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryBoundary>
    </Panel>
  );
}
