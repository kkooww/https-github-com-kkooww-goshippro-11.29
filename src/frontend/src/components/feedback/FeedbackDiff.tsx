import { cn } from "@/lib/utils";
import { useMemo } from "react";
import { type DiffSegment, diffText } from "./diffText";

function Side({
  label,
  segments,
  mark,
  empty,
  ocid,
}: {
  label: string;
  segments: DiffSegment[];
  mark: "del" | "add";
  empty: string;
  ocid: string;
}) {
  return (
    <div data-ocid={ocid} className="min-w-0 rounded-md border bg-muted/30">
      <div className="border-b px-3 py-1.5 text-xs font-medium text-muted-foreground">
        {label}
      </div>
      <p className="whitespace-pre-wrap break-words px-3 py-2 text-sm leading-relaxed">
        {segments.length === 0 && (
          <span className="text-muted-foreground">{empty}</span>
        )}
        {segments.map((seg, index) => {
          const key = `${seg.kind}-${index}`;
          if (seg.kind === "same") return <span key={key}>{seg.text}</span>;
          return (
            <mark
              key={key}
              className={cn(
                "rounded-sm px-0.5 font-medium",
                mark === "del"
                  ? "bg-destructive/15 text-destructive line-through decoration-2"
                  : "bg-success/20 text-foreground underline decoration-success decoration-2 underline-offset-2",
              )}
            >
              {seg.text}
            </mark>
          );
        })}
      </p>
    </div>
  );
}

/** Side by side comparison: removed text struck through on the left, added text underlined on the right. */
export function FeedbackDiff({
  original,
  edited,
}: {
  original: string;
  edited: string;
}) {
  const segments = useMemo(
    () => diffText(original, edited),
    [original, edited],
  );
  const left = segments.filter((s) => s.kind !== "add");
  const right = segments.filter((s) => s.kind !== "del");
  const changed = segments.some((s) => s.kind !== "same");

  return (
    <div className="space-y-1.5">
      <div className="grid gap-2 md:grid-cols-2">
        <Side
          label="建议原文"
          segments={left}
          mark="del"
          empty="(空)"
          ocid="feedback.original.panel"
        />
        <Side
          label="最终编辑后"
          segments={right}
          mark="add"
          empty="(已清空)"
          ocid="feedback.final.panel"
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {changed
          ? "删除线为被删去的内容,下划线为新增或改写的内容。"
          : "没有改动,直接使用了建议原文。"}
      </p>
    </div>
  );
}
