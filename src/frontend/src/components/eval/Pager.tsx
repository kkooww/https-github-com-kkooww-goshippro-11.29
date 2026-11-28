import { Button } from "@/components/ui/button";
import { formatCount } from "@/lib/format";

/** Compact previous/next pager for offset-based lists. */
export function Pager({
  ocid,
  offset,
  limit,
  total,
  onChange,
}: {
  ocid: string;
  offset: number;
  limit: number;
  total: number;
  onChange: (offset: number) => void;
}) {
  const from = total === 0 ? 0 : offset + 1;
  const to = Math.min(offset + limit, total);
  return (
    <div className="flex items-center justify-between gap-2 border-t px-4 py-2 text-xs text-muted-foreground">
      <span>
        第 {formatCount(from)}–{formatCount(to)} 条,共 {formatCount(total)} 条
      </span>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-ocid={`${ocid}.pagination_prev`}
          disabled={offset <= 0}
          onClick={() => onChange(Math.max(0, offset - limit))}
        >
          上一页
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-ocid={`${ocid}.pagination_next`}
          disabled={offset + limit >= total}
          onClick={() => onChange(offset + limit)}
        >
          下一页
        </Button>
      </div>
    </div>
  );
}
