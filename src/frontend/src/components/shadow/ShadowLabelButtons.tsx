import { ShadowLabel } from "@/backend";
import { Button } from "@/components/ui/button";
import { useLabelShadowRecord } from "@/hooks/useWorkflow";
import { errorText } from "@/lib/format";
import { SHADOW_LABEL_LABEL } from "@/lib/labels";
import { Check, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/** Right / wrong label actions for one shadow record. */
export function ShadowLabelButtons({
  recordId,
  current,
  index,
}: {
  recordId: bigint;
  current?: ShadowLabel | null;
  index: number;
}) {
  const label = useLabelShadowRecord();
  const [applied, setApplied] = useState<ShadowLabel | null>(null);
  const shown = applied ?? current ?? null;

  function apply(next: ShadowLabel) {
    label.mutate(
      { id: recordId, label: next, note: null },
      {
        onSuccess: () => {
          setApplied(next);
          toast.success(`已标记为「${SHADOW_LABEL_LABEL[next]}」`);
        },
        onError: (err) => toast.error(errorText(err)),
      },
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <Button
        type="button"
        size="sm"
        variant={shown === ShadowLabel.correct ? "default" : "outline"}
        data-ocid={`shadow.label_correct_button.${index}`}
        disabled={label.isPending}
        aria-pressed={shown === ShadowLabel.correct}
        onClick={() => apply(ShadowLabel.correct)}
      >
        <Check className="size-3.5" aria-hidden="true" />
        {SHADOW_LABEL_LABEL[ShadowLabel.correct]}
      </Button>
      <Button
        type="button"
        size="sm"
        variant={shown === ShadowLabel.wrong ? "destructive" : "outline"}
        data-ocid={`shadow.label_wrong_button.${index}`}
        disabled={label.isPending}
        aria-pressed={shown === ShadowLabel.wrong}
        onClick={() => apply(ShadowLabel.wrong)}
      >
        <X className="size-3.5" aria-hidden="true" />
        {SHADOW_LABEL_LABEL[ShadowLabel.wrong]}
      </Button>
    </div>
  );
}
