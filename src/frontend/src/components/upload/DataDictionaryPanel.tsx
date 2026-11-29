import type { DataDictionaryEntry } from "@/backend";
import { Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { useDataDictionary } from "@/hooks/useUpload";
import { formatCount, formatDateTime } from "@/lib/format";

const TH =
  "sticky top-0 z-10 whitespace-nowrap border-b bg-muted px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const TD = "border-b px-3 py-2 align-top text-sm";

/** Backend marker for columns the reading-format standard does not cover. */
const UNCONFIRMED = "含义待人工确认";

function standardFieldCount(entry: DataDictionaryEntry): number {
  return entry.fields.filter((f) => f.meaning && f.meaning !== UNCONFIRMED)
    .length;
}

function timeRange(entry: DataDictionaryEntry): string {
  if (entry.timeStart === undefined && entry.timeEnd === undefined) {
    return "未识别";
  }
  return `${formatDateTime(entry.timeStart)} ~ ${formatDateTime(entry.timeEnd)}`;
}

/** Stable unique keys for names that may repeat (a CSV can carry two columns with the same header). */
function withKeys<T extends { name: string }>(items: T[]): Array<[string, T]> {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const count = (seen.get(item.name) ?? 0) + 1;
    seen.set(item.name, count);
    return [count === 1 ? item.name : `${item.name}#${count}`, item];
  });
}

function DictionaryTable({ entries }: { entries: DataDictionaryEntry[] }) {
  return (
    <div className="max-h-[32rem] overflow-auto">
      <table
        data-ocid="upload.dictionary_table"
        className="w-full min-w-[72rem] border-separate border-spacing-0"
      >
        <thead>
          <tr>
            <th className={TH}>页签</th>
            <th className={`${TH} text-right`}>表头行</th>
            <th className={`${TH} text-right`}>行数</th>
            <th className={TH}>主键</th>
            <th className={TH}>时区</th>
            <th className={TH}>时间范围</th>
            <th className={TH}>字段与含义</th>
            <th className={TH}>缺口</th>
            <th className={TH}>风险</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry, index) => (
            <tr
              key={entry.tab}
              data-ocid={`upload.dictionary_row.${index + 1}`}
            >
              <td className={`${TD} whitespace-nowrap font-medium`}>
                {entry.tab}
              </td>
              <td className={`${TD} text-right tabular-nums`}>
                第 {String(entry.headerRowIndex)} 行
              </td>
              <td className={`${TD} text-right tabular-nums`}>
                {formatCount(entry.rowCount)}
              </td>
              <td className={`${TD} min-w-40`}>{entry.primaryKey}</td>
              <td className={`${TD} min-w-48 text-xs`}>{entry.timeZone}</td>
              <td className={`${TD} whitespace-nowrap tabular-nums`}>
                {timeRange(entry)}
              </td>
              <td className={`${TD} min-w-56`}>
                <details>
                  <summary className="cursor-pointer text-xs text-muted-foreground">
                    共 {entry.fields.length} 个字段 · 标准含义{" "}
                    {standardFieldCount(entry)} 个
                  </summary>
                  <dl className="mt-1 space-y-0.5 text-xs">
                    {withKeys(entry.fields).map(([key, field]) => (
                      <div key={key} className="flex gap-2">
                        <dt className="shrink-0 font-medium">{field.name}</dt>
                        <dd
                          className={
                            field.meaning === UNCONFIRMED
                              ? "rounded px-1 badge-conform-partial"
                              : "text-muted-foreground"
                          }
                        >
                          {field.meaning || UNCONFIRMED}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </details>
              </td>
              <td className={`${TD} min-w-56`}>
                {entry.gaps.length === 0 ? (
                  "—"
                ) : (
                  <ul className="list-disc space-y-0.5 pl-4 text-xs">
                    {entry.gaps.map((gap) => (
                      <li key={gap}>{gap}</li>
                    ))}
                  </ul>
                )}
              </td>
              <td className={`${TD} min-w-48 text-xs`}>{entry.risk}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DataDictionaryPanel() {
  const query = useDataDictionary();
  return (
    <Panel title="数据字典" bodyClassName="p-0" className="overflow-hidden">
      <QueryBoundary
        query={query}
        isEmpty={(data) => data.length === 0}
        emptyTitle="还没有数据字典"
        emptyDescription="上传并确认 CSV 后,这里会列出每个页签的表头行、主键、时区和时间范围。"
      >
        {(entries) => <DictionaryTable entries={entries} />}
      </QueryBoundary>
    </Panel>
  );
}
