import { type FeedbackRecord, FeedbackReviewState } from "@/backend";
import { ToneBadge } from "@/components/Badges";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useReviewFeedback } from "@/hooks/usePluginData";
import { formatDateTime } from "@/lib/format";
import { Check, X } from "lucide-react";
import { useId, useState } from "react";
import { FeedbackDiff } from "./FeedbackDiff";
import { FEEDBACK_STATE_LABEL } from "./diffText";

const STATE_TONE = {
  [FeedbackReviewState.pending]: "pending",
  [FeedbackReviewState.adopted]: "approved",
  [FeedbackReviewState.ignored]: "expired",
} as const;

export function FeedbackRecordCard({
  record,
  position,
}: {
  record: FeedbackRecord;
  position: number;
}) {
  const review = useReviewFeedback();
  const noteId = useId();
  const [note, setNote] = useState(record.reviewerNote ?? "");

  const submit = (state: FeedbackReviewState) => {
    const trimmed = note.trim();
    review.mutate({
      id: record.id,
      state,
      note: trimmed === "" ? undefined : trimmed,
    });
  };

  return (
    <li data-ocid={`feedback.item.${position}`} className="space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <ToneBadge tone={STATE_TONE[record.reviewState]}>
          {FEEDBACK_STATE_LABEL[record.reviewState]}
        </ToneBadge>
        <span className="min-w-0 break-words font-display text-sm font-semibold">
          {record.groupName || "(未记录群名)"}
        </span>
        <span className="text-sm text-muted-foreground">
          主题:{record.topic || "—"}
        </span>
        <time className="ml-auto text-xs tabular-nums text-muted-foreground">
          {formatDateTime(record.occurredAt)}
        </time>
      </div>

      <FeedbackDiff
        original={record.suggestionText}
        edited={record.finalText}
      />

      <div className="grid gap-2 md:grid-cols-[1fr_auto] md:items-end">
        <div className="space-y-1">
          <label htmlFor={noteId} className="text-xs font-medium">
            审核备注(可选)
          </label>
          <Textarea
            id={noteId}
            data-ocid={`feedback.note.textarea.${position}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            maxLength={500}
            placeholder="例如:改动更贴近客户语气,可用于优化"
            className="min-h-0 resize-y text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            data-ocid={`feedback.adopt_button.${position}`}
            disabled={review.isPending}
            variant={
              record.reviewState === FeedbackReviewState.adopted
                ? "secondary"
                : "default"
            }
            onClick={() => submit(FeedbackReviewState.adopted)}
          >
            <Check className="size-4" aria-hidden="true" />
            采纳优化
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-ocid={`feedback.ignore_button.${position}`}
            disabled={review.isPending}
            onClick={() => submit(FeedbackReviewState.ignored)}
          >
            <X className="size-4" aria-hidden="true" />
            忽略
          </Button>
        </div>
      </div>
      {review.isPending && (
        <p className="text-xs text-muted-foreground">正在保存…</p>
      )}
      {record.reviewerNote && (
        <p className="text-xs text-muted-foreground">
          已保存备注:{record.reviewerNote}
        </p>
      )}
    </li>
  );
}
