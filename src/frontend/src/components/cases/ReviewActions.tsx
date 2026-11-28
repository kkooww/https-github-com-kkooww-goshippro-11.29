import { type Case, ReviewAction, ReviewTarget } from "@/backend";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useReviewItem } from "@/hooks/useKnowledge";
import { errorText } from "@/lib/format";
import { REVIEW_ACTION_LABEL } from "@/lib/labels";
import { useState } from "react";
import { toast } from "sonner";

const ACTIONS: {
  action: ReviewAction;
  variant: "default" | "outline" | "destructive";
}[] = [
  { action: ReviewAction.approve, variant: "default" },
  { action: ReviewAction.sendBack, variant: "outline" },
  { action: ReviewAction.reject, variant: "destructive" },
];

const OCID: Record<ReviewAction, string> = {
  approve: "cases.review.approve_button",
  sendBack: "cases.review.send_back_button",
  reject: "cases.review.reject_button",
};

/** Approve, reject or send back a case; shown to administrators and reviewers only. */
export function ReviewActions({ item }: { item: Case }) {
  const review = useReviewItem();
  const [note, setNote] = useState("");
  const flagged = item.privacyFlags.length > 0;

  const submit = (action: ReviewAction) => {
    const captured = note;
    review.mutate(
      {
        target: ReviewTarget.caseItem,
        id: item.id,
        action,
        note: captured.trim(),
      },
      {
        onSuccess: () => {
          setNote("");
          toast.success(
            `案例 #${item.id.toString()}:${REVIEW_ACTION_LABEL[action]}`,
          );
        },
      },
    );
  };

  const needsNote = note.trim().length === 0;
  return (
    <div className="space-y-2" data-ocid="cases.review.panel">
      <label className="block text-xs font-medium" htmlFor="case-review-note">
        审核意见
      </label>
      <Textarea
        id="case-review-note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        placeholder="驳回或退回时必须填写原因"
        data-ocid="cases.review.textarea"
      />
      <div className="flex flex-wrap items-center gap-2">
        {ACTIONS.map(({ action, variant }) => {
          const blocked =
            review.isPending ||
            (action === ReviewAction.approve && flagged) ||
            (action !== ReviewAction.approve && needsNote);
          return (
            <Button
              key={action}
              type="button"
              size="sm"
              variant={variant}
              disabled={blocked}
              onClick={() => submit(action)}
              data-ocid={OCID[action]}
            >
              {REVIEW_ACTION_LABEL[action]}
            </Button>
          );
        })}
      </div>
      {flagged && (
        <p className="text-xs text-destructive">
          存在隐私标记,无法通过;可退回修改或驳回。
        </p>
      )}
      {!flagged && needsNote && (
        <p className="text-xs text-muted-foreground">
          退回修改与驳回需先填写审核意见。
        </p>
      )}
      {review.isError && (
        <p
          role="alert"
          className="text-xs text-destructive"
          data-ocid="cases.review.error_state"
        >
          {errorText(review.error)}
        </p>
      )}
    </div>
  );
}
