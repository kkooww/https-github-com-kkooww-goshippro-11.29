import { ToneBadge } from "@/components/Badges";
import { Button } from "@/components/ui/button";
import type { SuggestionItem } from "@/lib/suggestionEngine";
import { Check, Copy, FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const KIND_LABEL = { case: "案例", rule: "规则", template: "模板" } as const;

function statusText(status: string): string {
  return status.trim().toLowerCase() === "approved" ? "已批准" : status;
}

/** One suggestion option: draft in the customer's language, Chinese rationale, sources, copy button. */
export function SuggestionCard({
  item,
  index,
}: {
  item: SuggestionItem;
  index: number;
}) {
  const { option } = item;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(option.draft);
      setCopied(true);
      toast.success("已复制,请自行粘贴到输入框(不会自动发送)");
    } catch {
      toast.error("复制失败,请手动选中文字后复制");
    }
  }

  return (
    <article
      data-ocid={`suggest.option.card.${index}`}
      className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4 shadow-subtle"
    >
      <header className="flex flex-wrap items-center gap-2">
        <span className="inline-flex size-6 items-center justify-center rounded-sm bg-primary text-xs font-semibold text-primary-foreground">
          {index}
        </span>
        <h3 className="min-w-0 flex-1 break-words font-display text-sm font-semibold">
          {option.label}
        </h3>
        <span className="rounded-sm border px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
          {option.language}
        </span>
        <ToneBadge tone="approved">已批准</ToneBadge>
      </header>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground">
          回复草稿 · 客户原语言
        </p>
        <p
          lang={option.language}
          data-ocid={`suggest.option.draft.${index}`}
          className="whitespace-pre-wrap break-words rounded-md border bg-muted/50 p-3 text-sm leading-relaxed"
        >
          {option.draft}
        </p>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground">决策理由</p>
        <p className="whitespace-pre-wrap break-words text-sm">
          {option.rationaleZh || "未填写决策理由"}
        </p>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground">
          出处与批准状态
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {option.sources.map((s) => (
            <li
              key={`${s.kind}-${s.id}`}
              className="inline-flex max-w-full items-center gap-1 rounded-sm border bg-background px-1.5 py-0.5 text-xs"
            >
              <FileText
                className="size-3 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="truncate">
                {KIND_LABEL[s.kind]} · {s.title || s.id}
                {s.version ? ` · ${s.version}` : ""}
              </span>
              <span className="shrink-0 text-muted-foreground">
                {statusText(s.approvedStatus)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          onClick={() => void copy()}
          data-ocid={`suggest.option.copy_button.${index}`}
        >
          {copied ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          {copied ? "已复制" : "一键复制"}
        </Button>
      </div>
    </article>
  );
}
