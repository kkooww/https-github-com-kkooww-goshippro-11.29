import type { BatchApproveResult } from "@/backend";
import { Button } from "@/components/ui/button";
import { formatCount } from "@/lib/format";
import { CheckCircle2, X } from "lucide-react";

/** Outcome of the last batch approval, listing every skipped option with its Chinese reason. */
export function BatchResultNotice({
  result,
  onDismiss,
}: {
  result: BatchApproveResult;
  onDismiss: () => void;
}) {
  return (
    <div
      aria-live="polite"
      data-ocid="approvals.batch.success_state"
      className="rounded-lg border bg-card p-4 shadow-subtle"
    >
      <div className="flex items-start gap-2">
        <CheckCircle2
          className="mt-0.5 size-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold">
            批量批准完成:已批准 {formatCount(result.approved.length)} 条
            {result.skipped.length > 0 &&
              `,跳过 ${formatCount(result.skipped.length)} 条`}
          </p>
          {result.skipped.length > 0 && (
            <ul
              data-ocid="approvals.batch.skipped_list"
              className="mt-2 space-y-1 text-xs text-muted-foreground"
            >
              {result.skipped.map((s) => (
                <li key={s.id.toString()} className="break-words">
                  <span className="font-mono text-foreground">
                    #{formatCount(s.id)}
                  </span>{" "}
                  已跳过:{s.reasonZh}
                </li>
              ))}
            </ul>
          )}
        </div>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="size-7"
          aria-label="关闭批量结果"
          onClick={onDismiss}
          data-ocid="approvals.batch.close_button"
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
