import type { ExceptionItem } from "@/backend";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useResolveException } from "@/hooks/useWorkflow";
import { errorText } from "@/lib/format";
import { COMMON_LABEL } from "@/lib/labels";
import { useState } from "react";
import { toast } from "sonner";

function ResolveForm({
  item,
  onClose,
}: {
  item: ExceptionItem;
  onClose: () => void;
}) {
  const [resolution, setResolution] = useState(item.resolution ?? "");
  const resolve = useResolveException();
  const trimmed = resolution.trim();

  const submit = () => {
    if (!trimmed) return;
    resolve.mutate(
      { id: item.id, resolution: trimmed, handled: true },
      {
        onSuccess: () => {
          toast.success(`异常 #${String(item.id)} 已标记为已处理`);
          onClose();
        },
      },
    );
  };

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="resolution-note">处理说明(必填)</Label>
        <Textarea
          id="resolution-note"
          rows={5}
          value={resolution}
          onChange={(event) => setResolution(event.target.value)}
          placeholder="写明由谁、依据哪条证据、最终采用哪一种口径以及生效范围"
          data-ocid="exceptions.resolve_textarea"
        />
        <p className="text-xs text-muted-foreground">
          系统不会按多数陈述自动选边,必须由人工写明最终口径。
        </p>
      </div>
      {resolve.isError && (
        <p
          role="alert"
          className="text-sm text-destructive"
          data-ocid="exceptions.resolve_error_state"
        >
          {errorText(resolve.error)}
        </p>
      )}
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          data-ocid="exceptions.resolve_cancel_button"
        >
          {COMMON_LABEL.cancel}
        </Button>
        <Button
          type="submit"
          disabled={!trimmed || resolve.isPending}
          data-ocid="exceptions.resolve_submit_button"
        >
          {resolve.isPending ? "提交中…" : "确认已处理"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ResolveDialog({
  item,
  onClose,
}: {
  item: ExceptionItem | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent data-ocid="exceptions.resolve_dialog">
        <DialogHeader>
          <DialogTitle>标记已处理</DialogTitle>
          <DialogDescription>
            {item ? `异常 #${String(item.id)}:` : ""}
            填写人工处理结果后才能关闭该项。
          </DialogDescription>
        </DialogHeader>
        {item && (
          <ResolveForm key={String(item.id)} item={item} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}
