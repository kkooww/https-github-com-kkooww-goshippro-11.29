import type { WeeklyReviewCount } from "@/backend";
import { Panel } from "@/components/PageHeader";
import { formatCount, formatDate, timestampToDate } from "@/lib/format";
import { BellRing } from "lucide-react";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_WEEKS = 6;

function reminderText(weeks: WeeklyReviewCount[]): string {
  const latest = weeks[0] ? timestampToDate(weeks[0].weekStart) : null;
  if (!latest) {
    return "尚无每周审核记录。请在本周内审核待审案例、规则与模板。";
  }
  if (Date.now() - latest.getTime() >= WEEK_MS) {
    return "本周还没有审核记录。每周需审核一次,请尽快处理待审项。";
  }
  return "本周已有审核记录。下周请继续按周审核新增的待审项。";
}

export function WeeklyReviewPanel({
  weeks,
  waitingTotal,
}: {
  weeks: WeeklyReviewCount[];
  waitingTotal: bigint;
}) {
  const sorted = [...weeks].sort((a, b) =>
    a.weekStart === b.weekStart ? 0 : a.weekStart < b.weekStart ? 1 : -1,
  );
  const shown = sorted.slice(0, MAX_WEEKS);
  return (
    <Panel title="每周审核">
      <div
        data-ocid="overview.weekly.reminder"
        className="flex items-start gap-2 border-b bg-muted/40 px-4 py-2.5 text-sm"
      >
        <BellRing
          className="mt-0.5 size-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="font-medium">每周审核提醒</p>
          <p className="text-muted-foreground">{reminderText(sorted)}</p>
          {waitingTotal > 0n && (
            <p className="text-muted-foreground">
              当前共有 {formatCount(waitingTotal)} 项等待审核。
            </p>
          )}
        </div>
      </div>
      {shown.length === 0 ? null : (
        <table data-ocid="overview.weekly.table" className="w-full text-sm">
          <thead className="bg-muted/60 text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-1.5 text-left font-medium">
                周起始日
              </th>
              <th scope="col" className="px-4 py-1.5 text-right font-medium">
                通过
              </th>
              <th scope="col" className="px-4 py-1.5 text-right font-medium">
                退回
              </th>
              <th scope="col" className="px-4 py-1.5 text-right font-medium">
                驳回
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {shown.map((week, index) => (
              <tr
                key={String(week.weekStart)}
                data-ocid={`overview.weekly.row.${index + 1}`}
              >
                <td className="px-4 py-1.5 font-mono tabular-nums">
                  {formatDate(week.weekStart)}
                </td>
                <td className="px-4 py-1.5 text-right font-mono tabular-nums">
                  {formatCount(week.approved)}
                </td>
                <td className="px-4 py-1.5 text-right font-mono tabular-nums">
                  {formatCount(week.sentBack)}
                </td>
                <td className="px-4 py-1.5 text-right font-mono tabular-nums">
                  {formatCount(week.rejected)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
