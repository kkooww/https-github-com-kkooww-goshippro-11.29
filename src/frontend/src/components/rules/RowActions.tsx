import { KnowledgeStatus } from "@/backend";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

interface Props {
  status: KnowledgeStatus;
  index: number;
  prefix: string;
  isAdmin: boolean;
  busy: boolean;
  onEdit: () => void;
  onReview: () => void;
  onSetStatus: (status: KnowledgeStatus) => void;
}

/** Row actions shared by rules and templates: edit, submit for review, review, pause. */
export function RowActions({
  status,
  index,
  prefix,
  isAdmin,
  busy,
  onEdit,
  onReview,
  onSetStatus,
}: Props) {
  const canSubmit =
    status === KnowledgeStatus.draft || status === KnowledgeStatus.paused;
  return (
    <div className="flex flex-wrap justify-end gap-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-ocid={`${prefix}.edit_button.${index}`}
        onClick={onEdit}
      >
        编辑
      </Button>
      {canSubmit && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          data-ocid={`${prefix}.submit_button.${index}`}
          onClick={() => onSetStatus(KnowledgeStatus.pendingReview)}
        >
          {busy && (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          )}
          提交审核
        </Button>
      )}
      {status === KnowledgeStatus.pendingReview && isAdmin && (
        <Button
          type="button"
          size="sm"
          data-ocid={`${prefix}.review_button.${index}`}
          onClick={onReview}
        >
          审核
        </Button>
      )}
      {status === KnowledgeStatus.approved && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          data-ocid={`${prefix}.pause_button.${index}`}
          onClick={() => onSetStatus(KnowledgeStatus.paused)}
        >
          {busy && (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          )}
          暂停
        </Button>
      )}
    </div>
  );
}
