import type { FeedbackReviewState } from "@/backend";
import { PageHeader, Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { FeedbackImportPanel } from "@/components/feedback/FeedbackImportPanel";
import { FeedbackRecordCard } from "@/components/feedback/FeedbackRecordCard";
import {
  FEEDBACK_STATE_LABEL,
  FEEDBACK_STATE_ORDER,
} from "@/components/feedback/diffText";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFeedbackRecords } from "@/hooks/usePluginData";
import { navItemForPath } from "@/lib/labels";
import { Info } from "lucide-react";
import { useState } from "react";

type Filter = "all" | FeedbackReviewState;

const FILTER_LABEL: Record<Filter, string> = {
  all: "全部",
  ...FEEDBACK_STATE_LABEL,
};

export default function FeedbackPage() {
  const nav = navItemForPath("/feedback");
  const query = useFeedbackRecords();
  const [filter, setFilter] = useState<Filter>("all");

  const filters: Filter[] = ["all", ...FEEDBACK_STATE_ORDER];
  const countOf = (f: Filter) =>
    f === "all"
      ? (query.data?.length ?? 0)
      : (query.data?.filter((r) => r.reviewState === f).length ?? 0);

  return (
    <div data-ocid="feedback.page" className="space-y-4">
      <PageHeader title={nav.label} description={nav.description} />

      <div
        data-ocid="feedback.note.panel"
        className="flex items-start gap-2 rounded-md border bg-accent/50 px-3 py-2 text-sm"
      >
        <Info
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <p>
          「已采纳优化」的记录只作为之后审核方案时的参考资料,不会自动改动任何方案,也不会进入插件知识包。
        </p>
      </div>

      <Panel
        title="选择与修改记录"
        actions={
          <Tabs
            value={filter}
            onValueChange={(value) => setFilter(value as Filter)}
          >
            <TabsList
              data-ocid="feedback.filter.tab"
              className="h-auto flex-wrap"
            >
              {filters.map((f) => (
                <TabsTrigger
                  key={f}
                  value={f}
                  data-ocid={`feedback.filter.${f}`}
                >
                  {FILTER_LABEL[f]}
                  {query.data && (
                    <span className="ml-1 tabular-nums text-muted-foreground">
                      {countOf(f)}
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
      >
        <QueryBoundary
          query={query}
          isEmpty={(data) => data.length === 0}
          emptyTitle="还没有导入记录"
          emptyDescription="在下方选择插件导出的记录文件并导入后,这里会显示每次建议的选择和修改。"
        >
          {(records) => {
            const shown =
              filter === "all"
                ? records
                : records.filter((r) => r.reviewState === filter);
            const ordered = [...shown].sort((a, b) =>
              a.occurredAt > b.occurredAt
                ? -1
                : a.occurredAt < b.occurredAt
                  ? 1
                  : 0,
            );
            if (ordered.length === 0) {
              return (
                <p
                  data-ocid="feedback.filter_empty_state"
                  className="px-4 py-10 text-center text-sm text-muted-foreground"
                >
                  没有「{FILTER_LABEL[filter]}」状态的记录。
                </p>
              );
            }
            return (
              <ul data-ocid="feedback.list" className="divide-y">
                {ordered.map((record, index) => (
                  <FeedbackRecordCard
                    key={record.id}
                    record={record}
                    position={index + 1}
                  />
                ))}
              </ul>
            );
          }}
        </QueryBoundary>
      </Panel>

      <FeedbackImportPanel />
    </div>
  );
}
