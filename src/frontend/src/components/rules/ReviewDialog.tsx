import { ReviewAction, type ReviewTarget } from "@/backend";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useReviewItem } from "@/hooks/useKnowledge";
import { errorText } from "@/lib/format";
import {
  COMMON_LABEL,
  REVIEW_ACTION_LABEL,
  REVIEW_TARGET_LABEL,
} from "@/lib/labels";
import { useState } from "react";
import { toast } from "sonner";
import { Field } from "./common";

export interface ReviewRequest {
  target: ReviewTarget;
  id: bigint;
  title: string;
}

const ACTIONS: ReviewAction[] = [
  ReviewAction.approve,
  ReviewAction.sendBack,
  ReviewAction.reject,
];

const NOTE_REQUIRED: Record<ReviewAction, boolean> = {
  [ReviewAction.approve]: false,
  [ReviewAction.sendBack]: true,
  [ReviewAction.reject]: true,
};

function ReviewForm({
  request,
  onDone,
}: {
  request: ReviewRequest;
  onDone: () => void;
}) {
  const review = useReviewItem();
  const [action, setAction] = useState<ReviewAction>(ReviewAction.approve);
  const [note, setNote] = useState("");
  const missingNote = NOTE_REQUIRED[action] && note.trim() === "";

  function submit() {
    if (missingNote) return;
    review.mutate(
      { target: request.target, id: request.id, action, note: note.trim() },
      {
        onSuccess: () => {
          toast.success(`已${REVIEW_ACTION_LABEL[action]}`);
          onDone();
        },
      },
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <fieldset className="flex flex-wrap gap-2" data-ocid="rules.review.tab">
        <legend className="sr-only">审核动作</legend>
        {ACTIONS.map((item) => (
          <Button
            key={item}
            type="button"
            size="sm"
            variant={action === item ? "default" : "outline"}
            aria-pressed={action === item}
            data-ocid={`rules.review.${item}_button`}
            onClick={() => setAction(item)}
          >
            {REVIEW_ACTION_LABEL[item]}
          </Button>
        ))}
      </fieldset>
      <Field
        id="review-note"
        label={NOTE_REQUIRED[action] ? "审核意见(必填)" : "审核意见(选填)"}
      >
        <Textarea
          id="review-note"
          rows={3}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          data-ocid="rules.review.textarea"
        />
      </Field>
      {missingNote && (
        <p
          className="text-xs text-destructive"
          data-ocid="rules.review.error_state"
        >
          {REVIEW_ACTION_LABEL[action]}时必须填写审核意见,以便作者修改。
        </p>
      )}
      {review.isError && (
        <p
          role="alert"
          className="text-sm text-destructive"
          data-ocid="rules.review.error_state"
        >
          {errorText(review.error)}
        </p>
      )}
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onDone}
          data-ocid="rules.review.cancel_button"
        >
          {COMMON_LABEL.cancel}
        </Button>
        <Button
          type="submit"
          disabled={review.isPending || missingNote}
          data-ocid="rules.review.submit_button"
        >
          {review.isPending ? "提交中…" : `确认${REVIEW_ACTION_LABEL[action]}`}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ReviewDialog({
  request,
  onClose,
}: {
  request: ReviewRequest | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-ocid="rules.review.dialog">
        {request && (
          <>
            <DialogHeader>
              <DialogTitle>
                审核{REVIEW_TARGET_LABEL[request.target]} #
                {request.id.toString()}
              </DialogTitle>
              <DialogDescription className="break-words">
                {request.title}
              </DialogDescription>
            </DialogHeader>
            <ReviewForm request={request} onDone={onClose} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
