import { type ShadowLabel, ShadowOutcome, type ShadowResult } from "@/backend";
import { ShadowOutcomeBadge } from "@/components/Badges";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ShadowLabelButtons } from "./ShadowLabelButtons";

function IdChips({ prefix, ids }: { prefix: string; ids: bigint[] }) {
  if (ids.length === 0)
    return <span className="text-sm text-muted-foreground">无</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {ids.map((id) => (
        <span
          key={id.toString()}
          className="rounded-sm border bg-muted px-1.5 py-0.5 font-mono text-xs"
        >
          {prefix} #{id.toString()}
        </span>
      ))}
    </div>
  );
}

function Field({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
      {children}
    </div>
  );
}

export function ShadowResultView({
  result,
  labelled,
}: {
  result: ShadowResult;
  labelled?: ShadowLabel | null;
}) {
  const [copied, setCopied] = useState(false);
  const escalate = result.outcome === ShadowOutcome.escalate;

  async function copyDraft() {
    if (!result.draft) return;
    try {
      await navigator.clipboard.writeText(result.draft);
      setCopied(true);
      toast.success("草稿已复制");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("复制失败,请手动选择文本复制");
    }
  }

  return (
    <div className="space-y-4 p-4" data-ocid="shadow.result.panel">
      <div className="flex flex-wrap items-center gap-2">
        <ShadowOutcomeBadge outcome={result.outcome} />
        <span className="text-xs text-muted-foreground">
          记录 #{result.recordId.toString()}
        </span>
      </div>

      {escalate ? (
        <div
          role="alert"
          data-ocid="shadow.escalation.error_state"
          className="flex gap-3 rounded-md border-2 border-destructive bg-destructive/10 p-4"
        >
          <AlertTriangle
            className="mt-0.5 size-6 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-1">
            <p className="font-display text-base font-semibold text-destructive">
              必须转人工处理,不生成回复草稿
            </p>
            <p className="break-words text-sm">
              {result.escalationReason ?? "该消息命中必须转人工的场景。"}
            </p>
          </div>
        </div>
      ) : (
        <Field title={`回复草稿(原文语言:${result.language || "未识别"})`}>
          <div className="space-y-2">
            <p
              data-ocid="shadow.draft.panel"
              className="whitespace-pre-wrap break-words rounded-md border bg-muted/40 p-3 text-sm"
            >
              {result.draft ?? "未生成草稿"}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-ocid="shadow.copy_button"
              disabled={!result.draft}
              onClick={() => void copyDraft()}
            >
              {copied ? (
                <Check className="size-3.5" aria-hidden="true" />
              ) : (
                <Copy className="size-3.5" aria-hidden="true" />
              )}
              {copied ? "已复制" : "复制草稿"}
            </Button>
          </div>
        </Field>
      )}

      <Field title="判断依据(中文)">
        <p className="whitespace-pre-wrap break-words text-sm">
          {result.rationaleZh}
        </p>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field title="引用规则">
          <IdChips prefix="规则" ids={result.citedRuleIds} />
        </Field>
        <Field title="引用案例">
          <IdChips prefix="案例" ids={result.citedCaseIds} />
        </Field>
      </div>

      <Field title="缺失信息">
        {result.missingInfo.length === 0 ? (
          <span className="text-sm text-muted-foreground">无</span>
        ) : (
          <ul className="list-disc space-y-0.5 pl-5 text-sm">
            {result.missingInfo.map((item) => (
              <li key={item} className="break-words">
                {item}
              </li>
            ))}
          </ul>
        )}
      </Field>

      <div className="flex flex-wrap items-center gap-3 border-t pt-3">
        <span className="text-sm font-medium">这次判断对吗?</span>
        <ShadowLabelButtons
          recordId={result.recordId}
          current={labelled}
          index={0}
        />
      </div>
    </div>
  );
}
