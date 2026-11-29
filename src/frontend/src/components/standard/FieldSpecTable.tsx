import { FieldRequirement, type StandardField } from "@/backend";

function Chips({ items, strike }: { items: string[]; strike?: boolean }) {
  if (items.length === 0) {
    return <span className="text-muted-foreground">—</span>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((item) => (
        <span
          key={item}
          className={
            strike
              ? "chip-alias text-muted-foreground line-through decoration-destructive/60"
              : "chip-alias"
          }
        >
          {item}
        </span>
      ))}
    </div>
  );
}

/** Standard fields table for one tab. */
export function FieldSpecTable({
  fields,
  tabNumber,
}: {
  fields: StandardField[];
  tabNumber: number;
}) {
  if (fields.length === 0) {
    return (
      <p
        data-ocid="read_standard.fields.empty_state"
        className="px-4 py-8 text-center text-sm text-muted-foreground"
      >
        该表格未定义标准字段。
      </p>
    );
  }
  return (
    <div className="max-h-[70vh] overflow-auto scrollbar-thin">
      <table
        className="table-spec min-w-[860px]"
        data-ocid={`read_standard.fields.table.${tabNumber}`}
      >
        <thead>
          <tr>
            <th scope="col">标准字段</th>
            <th scope="col">中文含义</th>
            <th scope="col">必填</th>
            <th scope="col">可接受表头同义词</th>
            <th scope="col">排除表头词</th>
            <th scope="col">取值格式</th>
          </tr>
        </thead>
        <tbody>
          {fields.map((field, index) => (
            <tr
              key={field.name}
              data-ocid={`read_standard.fields.row.${index + 1}`}
            >
              <td className="num whitespace-nowrap font-medium">
                {field.name}
              </td>
              <td className="min-w-[7rem]">{field.meaningZh}</td>
              <td>
                {field.requirement === FieldRequirement.required ? (
                  <span className="tag-required inline-flex rounded px-1.5 text-xs">
                    必填
                  </span>
                ) : (
                  <span className="tag-optional inline-flex rounded px-1.5 text-xs">
                    选填
                  </span>
                )}
              </td>
              <td className="min-w-[12rem]">
                <Chips items={field.headerSynonyms} />
              </td>
              <td className="min-w-[8rem]">
                <Chips items={field.excludedHeaderWords} strike />
              </td>
              <td className="num min-w-[10rem] break-words text-xs">
                {field.valueFormat || "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
