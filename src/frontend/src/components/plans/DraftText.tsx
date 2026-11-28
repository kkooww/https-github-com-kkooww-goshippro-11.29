import { Button } from "@/components/ui/button";
import { Copy } from "lucide-react";
import { toast } from "sonner";

const PLACEHOLDER = /(\{\{[^}]*\}\}|\{[^}]*\}|\[[^\]]*\]|<[^>]*>|%\w+%)/;

interface Segment {
  key: number;
  text: string;
  placeholder: boolean;
}

function segments(text: string): Segment[] {
  let offset = 0;
  return text
    .split(PLACEHOLDER)
    .filter((part) => part !== "")
    .map((part) => {
      const segment = {
        key: offset,
        text: part,
        placeholder: PLACEHOLDER.test(part),
      };
      offset += part.length;
      return segment;
    });
}

/** Reply draft in the customer's language with placeholders highlighted, plus a copy-only action. */
export function DraftText({
  draft,
  language,
  index,
}: {
  draft: string;
  language: string;
  index: number;
}) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft);
      toast.success("回复草稿已复制(仅复制,不会发送给客户)");
    } catch {
      toast.error("复制失败,请手动选中文字后复制");
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          回复草稿 · 客户原语言({language})
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void copy()}
          data-ocid={`plans.option.copy_button.${index}`}
        >
          <Copy className="size-3.5" aria-hidden="true" />
          复制草稿
        </Button>
      </div>
      <p
        lang={language}
        className="whitespace-pre-wrap break-words rounded-md border bg-muted/50 p-3 text-sm leading-relaxed"
      >
        {segments(draft).map((s) =>
          s.placeholder ? (
            <mark
              key={s.key}
              className="rounded-sm bg-accent px-1 font-mono text-xs text-accent-foreground"
            >
              {s.text}
            </mark>
          ) : (
            <span key={s.key}>{s.text}</span>
          ),
        )}
      </p>
    </div>
  );
}
