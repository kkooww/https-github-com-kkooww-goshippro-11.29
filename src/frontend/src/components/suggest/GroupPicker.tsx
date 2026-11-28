import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeName } from "@/lib/pluginPack";
import type { PackGroup } from "@/lib/pluginTypes";
import { cn } from "@/lib/utils";
import { Check, Search } from "lucide-react";
import { useId, useMemo } from "react";

const MAX_LISTED = 50;

/** Search box plus a scrollable list of mapped groups; typing or picking sets the group name. */
export function GroupPicker({
  groups,
  value,
  onChange,
}: {
  groups: PackGroup[];
  value: string;
  onChange: (name: string) => void;
}) {
  const inputId = useId();
  const wanted = normalizeName(value);

  const filtered = useMemo(() => {
    if (wanted === "") return groups;
    return groups.filter(
      (g) =>
        normalizeName(g.groupName).includes(wanted) ||
        normalizeName(g.customerName).includes(wanted),
    );
  }, [groups, wanted]);

  const shown = filtered.slice(0, MAX_LISTED);

  return (
    <div className="space-y-2">
      <Label htmlFor={inputId}>群名</Label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id={inputId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="搜索或输入群名"
          autoComplete="off"
          className="pl-8"
          data-ocid="suggest.group_search_input"
        />
      </div>
      <div
        data-ocid="suggest.group_list"
        className="max-h-48 overflow-y-auto rounded-md border bg-background"
      >
        {shown.length === 0 ? (
          <p className="px-3 py-4 text-center text-xs text-muted-foreground">
            没有匹配的群名
          </p>
        ) : (
          <ul>
            {shown.map((g, i) => {
              const selected = normalizeName(g.groupName) === wanted;
              return (
                <li key={g.groupName}>
                  <button
                    type="button"
                    onClick={() => onChange(g.groupName)}
                    aria-pressed={selected}
                    data-ocid={`suggest.group_item.${i + 1}`}
                    className={cn(
                      "flex min-h-9 w-full items-center gap-2 px-3 py-1.5 text-left text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                      selected && "bg-accent text-accent-foreground",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{g.groupName}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {g.customerName}
                      </span>
                    </span>
                    {selected && (
                      <Check className="size-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {filtered.length > MAX_LISTED && (
        <p className="text-xs text-muted-foreground">
          仅显示前 {MAX_LISTED} 个,共 {filtered.length} 个,请继续输入缩小范围。
        </p>
      )}
    </div>
  );
}
