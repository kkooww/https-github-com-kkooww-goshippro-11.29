import type { PendingCounts } from "@/backend";
import { ToneBadge } from "@/components/Badges";
import { Panel } from "@/components/PageHeader";
import { formatCount } from "@/lib/format";
import { Link } from "@tanstack/react-router";

interface Row {
  key: string;
  label: string;
  count: bigint;
  path: string;
}

export function PendingPanel({ pending }: { pending: PendingCounts }) {
  const rows: Row[] = [
    { key: "cases", label: "待审案例", count: pending.cases, path: "/cases" },
    { key: "rules", label: "待审规则", count: pending.rules, path: "/rules" },
    {
      key: "templates",
      label: "待审回复模板",
      count: pending.templates,
      path: "/rules",
    },
    {
      key: "exceptions",
      label: "未处理冲突与升级",
      count: pending.exceptions,
      path: "/exceptions",
    },
    {
      key: "blocking",
      label: "其中阻塞项",
      count: pending.blockingExceptions,
      path: "/exceptions",
    },
  ];
  const total =
    pending.cases + pending.rules + pending.templates + pending.exceptions;
  return (
    <Panel
      title="待审核数量"
      actions={
        <span className="text-xs text-muted-foreground tabular-nums">
          合计 {formatCount(total)}
        </span>
      }
    >
      <table data-ocid="overview.pending.table" className="w-full text-sm">
        <caption className="sr-only">各类待审核数量</caption>
        <tbody className="divide-y">
          {rows.map((row, index) => (
            <tr
              key={row.key}
              data-ocid={`overview.pending.row.${index + 1}`}
              className="hover:bg-muted/50"
            >
              <th scope="row" className="px-4 py-2 text-left font-normal">
                <Link
                  to={row.path}
                  data-ocid={`overview.pending.link.${index + 1}`}
                  className="hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {row.label}
                </Link>
              </th>
              <td className="px-4 py-2 text-right font-mono tabular-nums">
                {row.key === "blocking" && row.count > 0n ? (
                  <ToneBadge tone="high">{formatCount(row.count)}</ToneBadge>
                ) : (
                  formatCount(row.count)
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}
