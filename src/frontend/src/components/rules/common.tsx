import { KnowledgeStatus } from "@/backend";
import { ToneBadge } from "@/components/Badges";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { nowTimestamp } from "@/lib/format";
import { COMMON_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export const PAGE_SIZE = 20;

/** Multi-line text box value to a trimmed list without blank entries. */
export function linesToList(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function listToLines(items: string[]): string {
  return items.join("\n");
}

/** An item past its expiry date or marked expired is no longer searched. */
export function isLapsed(
  status: KnowledgeStatus,
  expiryDate?: bigint | null,
): boolean {
  if (status === KnowledgeStatus.expired) return true;
  return (
    expiryDate !== undefined &&
    expiryDate !== null &&
    nowTimestamp() >= expiryDate
  );
}

export function ExpiredMark({ className }: { className?: string }) {
  return (
    <ToneBadge tone="expired" className={className}>
      已过期 · 不再检索
    </ToneBadge>
  );
}

export function Field({
  id,
  label,
  hint,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1", className)}>
      <Label htmlFor={id} className="text-xs font-medium">
        {label}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Labelled read-only block used inside expanded rows. */
export function Detail({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm">{children}</dd>
    </div>
  );
}

export function TextList({ items }: { items: string[] }) {
  if (items.length === 0) {
    return (
      <span className="text-muted-foreground">{COMMON_LABEL.noValue}</span>
    );
  }
  return (
    <ul className="list-disc space-y-0.5 pl-4">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export function Pager({
  offset,
  total,
  onChange,
  prefix,
}: {
  offset: number;
  total: number;
  onChange: (offset: number) => void;
  prefix: string;
}) {
  if (total <= PAGE_SIZE) return null;
  const end = Math.min(offset + PAGE_SIZE, total);
  return (
    <div className="flex items-center justify-between gap-2 border-t px-4 py-2 text-xs text-muted-foreground">
      <span>
        {COMMON_LABEL.total} {total} 条 · 当前 {offset + 1}–{end}
      </span>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-ocid={`${prefix}.pagination_prev`}
          disabled={offset === 0}
          onClick={() => onChange(Math.max(0, offset - PAGE_SIZE))}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          上一页
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-ocid={`${prefix}.pagination_next`}
          disabled={end >= total}
          onClick={() => onChange(offset + PAGE_SIZE)}
        >
          下一页
          <ChevronRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

const PLACEHOLDER_SPLIT = /(\{\{[^{}]+\}\}|\{[^{}]+\}|【[^【】]+】)/;

/** Renders a template body with variable tokens shown as visible placeholders. */
export function TemplateBody({ body }: { body: string }) {
  // split() with one capture group puts every placeholder at an odd index.
  const parts = body.split(PLACEHOLDER_SPLIT);
  let offset = 0;
  const nodes = parts.map((part, index) => {
    const key = `${offset}-${part}`;
    offset += part.length;
    return index % 2 === 1 ? (
      <mark
        key={key}
        className="rounded-sm border border-dashed border-primary/60 bg-accent px-1 font-mono text-xs text-accent-foreground"
      >
        {part}
      </mark>
    ) : (
      <span key={key}>{part}</span>
    );
  });
  return (
    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
      {nodes}
    </p>
  );
}
