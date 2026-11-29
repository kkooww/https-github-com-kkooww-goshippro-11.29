import { PageHeader } from "@/components/PageHeader";
import { ErrorState, LoadingState } from "@/components/StateViews";
import { StandardRulesPanel } from "@/components/standard/StandardRulesPanel";
import { StandardTabList } from "@/components/standard/StandardTabList";
import { TabSpecPanel } from "@/components/standard/TabSpecPanel";
import { useReadStandard } from "@/hooks/useReadStandard";
import { BookLock } from "lucide-react";
import { useState } from "react";

/** Read-only 《表格读取格式标准》: tab rules, field specs, chat rules and conformance levels. */
export default function ReadStandardPage() {
  const standard = useReadStandard();
  const data = standard.data;
  const [selected, setSelected] = useState<string | null>(null);

  const selectedIndex = data
    ? Math.max(
        0,
        data.tabs.findIndex((t) => t.tab === selected),
      )
    : 0;
  const current = data?.tabs[selectedIndex];

  return (
    <div data-ocid="read_standard.page" className="space-y-4">
      <PageHeader
        title={data ? `表格读取格式标准 ${data.version}` : "表格读取格式标准"}
        description={
          data
            ? `生效日期 ${data.effectiveDate} · 共 ${data.tabs.length} 类表格`
            : "上传文件的读取格式标准"
        }
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1 text-xs text-muted-foreground">
            <BookLock className="size-3.5" aria-hidden="true" />
            只读 · 当前生效版本
          </span>
        }
      />

      {standard.isError ? (
        <div className="rounded-lg border bg-card">
          <ErrorState
            error={standard.error}
            onRetry={() => {
              void standard.refetch();
            }}
          />
        </div>
      ) : !data ? (
        <div
          data-ocid="read_standard.loading_state"
          className="grid gap-4 lg:grid-cols-[15rem_1fr]"
        >
          <div className="rounded-lg border bg-card">
            <LoadingState rows={8} />
          </div>
          <div className="rounded-lg border bg-card">
            <LoadingState rows={6} />
          </div>
        </div>
      ) : (
        <>
          <div className="grid items-start gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
            <StandardTabList
              tabs={data.tabs}
              selected={current?.tab ?? ""}
              onSelect={setSelected}
            />
            {current ? (
              <TabSpecPanel tab={current} tabNumber={selectedIndex + 1} />
            ) : (
              <p
                data-ocid="read_standard.empty_state"
                className="rounded-lg border bg-card px-4 py-12 text-center text-sm text-muted-foreground"
              >
                标准中暂无表格类型。
              </p>
            )}
          </div>
          <StandardRulesPanel
            generalChatRules={data.generalChatRules}
            conformanceLevels={data.conformanceLevels}
          />
        </>
      )}
    </div>
  );
}
