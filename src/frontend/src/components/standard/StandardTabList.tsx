import type { TabStandard } from "@/backend";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";
import { useState } from "react";

/** Searchable list of the standard's tab types; selects one for the detail view. */
export function StandardTabList({
  tabs,
  selected,
  onSelect,
}: {
  tabs: TabStandard[];
  selected: string;
  onSelect: (tab: string) => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const indexed = tabs.map((tab, index) => ({ tab, number: index + 1 }));
  const visible = q
    ? indexed.filter(
        ({ tab }) =>
          tab.tab.toLowerCase().includes(q) ||
          tab.purpose.toLowerCase().includes(q) ||
          tab.recognitionByName.some((n) => n.toLowerCase().includes(q)),
      )
    : indexed;

  return (
    <nav
      aria-label="表格类型"
      className="rounded-lg border bg-card shadow-subtle lg:sticky lg:top-4"
    >
      <div className="border-b px-3 py-2.5">
        <h2 className="font-display text-base font-semibold">
          表格类型{" "}
          <span className="num text-muted-foreground">({tabs.length})</span>
        </h2>
        <div className="relative mt-2">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索表格名称或用途"
            aria-label="搜索表格类型"
            data-ocid="read_standard.tab.search_input"
            className="h-8 pl-8 text-sm"
          />
        </div>
      </div>
      <ul className="max-h-[60vh] overflow-y-auto p-1.5 scrollbar-thin lg:max-h-[calc(100vh-12rem)]">
        {visible.length === 0 && (
          <li
            data-ocid="read_standard.tab.empty_state"
            className="px-3 py-6 text-center text-sm text-muted-foreground"
          >
            没有匹配「{query}」的表格
          </li>
        )}
        {visible.map(({ tab, number }) => {
          const active = tab.tab === selected;
          return (
            <li key={tab.tab}>
              <button
                type="button"
                data-ocid={`read_standard.tab.item.${number}`}
                aria-current={active ? "true" : undefined}
                onClick={() => onSelect(tab.tab)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-accent font-medium text-accent-foreground rail-info"
                    : "hover:bg-muted",
                )}
              >
                <span className="num w-5 shrink-0 text-xs text-muted-foreground">
                  {number}.
                </span>
                <span className="min-w-0 flex-1 truncate">{tab.tab}</span>
                <span className="num shrink-0 text-xs text-muted-foreground">
                  {tab.fields.length}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
