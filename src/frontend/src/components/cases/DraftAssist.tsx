import type { CaseDraft, DraftSuggestions } from "@/backend";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useSuggestCaseDrafts } from "@/hooks/useKnowledge";
import { dateInputToTimestamp, errorText, formatCount } from "@/lib/format";
import { AlertTriangle, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";

const DRAFT_LIMIT = 5;

export function DraftAssist({
  onLoad,
}: {
  onLoad: (draft: CaseDraft, defaultOwner?: string) => void;
}) {
  const [groupRef, setGroupRef] = useState("");
  const [startDate, setStartDate] = useState("");
  const [loadedIndex, setLoadedIndex] = useState<number | null>(null);
  const suggest = useSuggestCaseDrafts();
  const result: DraftSuggestions | undefined = suggest.data;

  const run = () => {
    const ref = groupRef.trim();
    if (!ref) return;
    setLoadedIndex(null);
    suggest.mutate({
      groupRef: ref,
      startTime: dateInputToTimestamp(startDate),
      limit: DRAFT_LIMIT,
    });
  };

  return (
    <section
      className="space-y-3 rounded-md border bg-muted/40 p-3"
      aria-label="草稿辅助"
      data-ocid="cases.draft_assist.panel"
    >
      <div>
        <h3 className="flex items-center gap-1.5 font-display text-sm font-semibold">
          <Sparkles className="size-4 text-primary" aria-hidden="true" />
          草稿辅助
        </h3>
        <p className="text-xs text-muted-foreground">
          按群引用从已上传的消息中抽取事件草稿。草稿不会自动保存,载入表单后请逐项确认或修改。
        </p>
      </div>
      <div className="grid items-end gap-2 sm:grid-cols-[1fr_10rem_auto]">
        <div>
          <label htmlFor="da-group" className="mb-1 block text-xs font-medium">
            群引用
          </label>
          <Input
            id="da-group"
            value={groupRef}
            onChange={(e) => setGroupRef(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                run();
              }
            }}
            placeholder="脱敏后的群引用"
            data-ocid="cases.draft_assist.group_input"
          />
        </div>
        <div>
          <label htmlFor="da-start" className="mb-1 block text-xs font-medium">
            起始日期(可选)
          </label>
          <Input
            id="da-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            data-ocid="cases.draft_assist.start_input"
          />
        </div>
        <Button
          type="button"
          size="sm"
          disabled={suggest.isPending || groupRef.trim() === ""}
          onClick={run}
          data-ocid="cases.draft_assist.submit_button"
        >
          {suggest.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="size-4" aria-hidden="true" />
          )}
          {suggest.isPending ? "生成中…" : "生成草稿"}
        </Button>
      </div>

      {suggest.isPending && (
        <div aria-busy="true" data-ocid="cases.draft_assist.loading_state">
          <span className="sr-only">正在生成草稿</span>
          <Skeleton className="h-16 w-full" />
        </div>
      )}
      {suggest.isError && (
        <Alert variant="destructive" data-ocid="cases.draft_assist.error_state">
          <AlertTriangle className="size-4" aria-hidden="true" />
          <AlertDescription>
            草稿生成失败:{errorText(suggest.error)}
          </AlertDescription>
        </Alert>
      )}
      {result && !suggest.isPending && (
        <div className="space-y-2" aria-live="polite">
          <p
            className="text-xs text-muted-foreground"
            data-ocid="cases.draft_assist.customer"
          >
            {result.customerMatched ? (
              <>
                匹配客户:
                <strong className="text-foreground">
                  {result.customerName ?? "未命名"}
                </strong>
                ;默认归属:
                <strong className="text-foreground">
                  {result.defaultOwner ?? "未设置"}
                </strong>
              </>
            ) : (
              "该群未在客户台账中匹配到客户,已进入待核清单。"
            )}
            {result.onPendingList && result.customerMatched
              ? "(该群在待核清单中)"
              : ""}
            {" 共识别 "}
            {formatCount(result.totalEvents)} 个事件
            {result.skippedNoTime > 0n
              ? `,${formatCount(result.skippedNoTime)} 条消息缺少时间已跳过`
              : ""}
            。
          </p>
          {result.drafts.length === 0 ? (
            <p
              className="rounded-md border border-dashed px-3 py-4 text-center text-sm text-muted-foreground"
              data-ocid="cases.draft_assist.empty_state"
            >
              没有可生成的草稿。请确认群引用是否正确,或调整起始日期。
            </p>
          ) : (
            <ul className="space-y-2" data-ocid="cases.draft_assist.list">
              {result.drafts.map((d, i) => (
                <li
                  key={`${d.input.startTime}-${d.input.topic}`}
                  className="flex flex-col gap-2 rounded-md border bg-card p-3 sm:flex-row sm:items-start sm:justify-between"
                  data-ocid={`cases.draft_assist.item.${i + 1}`}
                >
                  <div className="min-w-0 space-y-1 text-sm">
                    <p className="break-words font-medium">
                      {d.input.topic || "(未命名主题)"}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      消息 {formatCount(d.messageCount)} 条 · 未核实发言人{" "}
                      {formatCount(d.unverifiedSenders)} 个
                    </p>
                    {d.notes.length > 0 && (
                      <ul className="list-inside list-disc text-xs text-muted-foreground">
                        {d.notes.map((n) => (
                          <li key={n} className="break-words">
                            {n}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={loadedIndex === i ? "secondary" : "outline"}
                    onClick={() => {
                      setLoadedIndex(i);
                      onLoad(d, result.defaultOwner);
                    }}
                    data-ocid={`cases.draft_assist.load_button.${i + 1}`}
                  >
                    {loadedIndex === i ? "已载入表单" : "载入表单"}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
