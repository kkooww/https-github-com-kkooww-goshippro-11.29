import { PageHeader, Panel } from "@/components/PageHeader";
import { ErrorState, LoadingState } from "@/components/StateViews";
import { ShadowForm } from "@/components/shadow/ShadowForm";
import { ShadowHistory } from "@/components/shadow/ShadowHistory";
import { ShadowPauseBar } from "@/components/shadow/ShadowPauseBar";
import { ShadowResultView } from "@/components/shadow/ShadowResultView";
import { useShadowPaused, useShadowReply } from "@/hooks/useWorkflow";
import { navItemForPath } from "@/lib/labels";
import { Info } from "lucide-react";

export default function ShadowPage() {
  const nav = navItemForPath("/shadow");
  const reply = useShadowReply();
  const paused = useShadowPaused();

  function generate(customerMessage: string, customerScope: string) {
    reply.mutate({ customerMessage, customerScope });
  }

  function retry() {
    if (reply.variables) reply.mutate(reply.variables);
  }

  return (
    <div data-ocid="shadow.page" className="space-y-4">
      <PageHeader title={nav.label} description={nav.description} />

      <div
        data-ocid="shadow.note"
        className="flex items-start gap-2 rounded-md border bg-muted/50 px-3 py-2 text-sm"
      >
        <Info
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <p>
          本页只做记录与复制:回复草稿仅供人工使用,系统不会向客户发送任何内容。
        </p>
      </div>

      <ShadowPauseBar />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="客户消息">
          <ShadowForm
            pending={reply.isPending}
            paused={paused.data === true}
            onSubmit={generate}
          />
        </Panel>
        <Panel title="影子回复结果">
          {reply.isPending ? (
            <div data-ocid="shadow.result.loading_state">
              <LoadingState rows={6} label="正在生成影子回复…" />
            </div>
          ) : reply.isError ? (
            <div data-ocid="shadow.result.error_state">
              <ErrorState error={reply.error} onRetry={retry} />
            </div>
          ) : reply.data ? (
            <ShadowResultView
              key={reply.data.recordId.toString()}
              result={reply.data}
            />
          ) : (
            <p
              data-ocid="shadow.result.empty_state"
              className="px-4 py-12 text-center text-sm text-muted-foreground"
            >
              填写客户消息并生成后,草稿、判断依据和引用会显示在这里。
            </p>
          )}
        </Panel>
      </div>

      <ShadowHistory />
    </div>
  );
}
