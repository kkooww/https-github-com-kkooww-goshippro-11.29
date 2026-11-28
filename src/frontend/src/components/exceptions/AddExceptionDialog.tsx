import { ExceptionKind } from "@/backend";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAddException } from "@/hooks/useWorkflow";
import { errorText } from "@/lib/format";
import { COMMON_LABEL, EXCEPTION_KIND_LABEL } from "@/lib/labels";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { joinScope, parseEvidence } from "./exceptionText";

const EVIDENCE_HINT = "每行一条:群引用 | 消息ID";

function Field({
  id,
  label,
  children,
  hint,
}: {
  id: string;
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function AddForm({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<ExceptionKind>(ExceptionKind.conflict);
  const [blocking, setBlocking] = useState(true);
  const [owner, setOwner] = useState("");
  const [scope, setScope] = useState("");
  const [description, setDescription] = useState("");
  const [sideA, setSideA] = useState("");
  const [sideB, setSideB] = useState("");
  const [evidenceA, setEvidenceA] = useState("");
  const [evidenceB, setEvidenceB] = useState("");
  const add = useAddException();

  const isConflict = kind === ExceptionKind.conflict;
  const missingSides = isConflict && (!sideA.trim() || !sideB.trim());
  const valid = description.trim().length > 0 && !missingSides;

  const submit = () => {
    if (!valid) return;
    add.mutate(
      {
        kind,
        blocking,
        description: joinScope(scope, description),
        owner: owner.trim() || undefined,
        sideA: sideA.trim() || undefined,
        sideB: sideB.trim() || undefined,
        evidenceA: parseEvidence(evidenceA),
        evidenceB: parseEvidence(evidenceB),
      },
      {
        onSuccess: () => {
          toast.success("已登记异常,等待人工处理");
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
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="exception-kind" label="类型">
          <Select
            value={kind}
            onValueChange={(v) => setKind(v as ExceptionKind)}
          >
            <SelectTrigger
              id="exception-kind"
              className="w-full"
              data-ocid="exceptions.form_kind_select"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[ExceptionKind.conflict, ExceptionKind.missing].map((k) => (
                <SelectItem key={k} value={k}>
                  {EXCEPTION_KIND_LABEL[k]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field id="exception-owner" label="负责人">
          <Input
            id="exception-owner"
            value={owner}
            onChange={(event) => setOwner(event.target.value)}
            placeholder="可留空,稍后指定"
            data-ocid="exceptions.owner_input"
          />
        </Field>
      </div>
      <Field id="exception-description" label="问题说明(必填)">
        <Textarea
          id="exception-description"
          rows={2}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder={
            isConflict
              ? "例如:两处对同一事项的口径不一致"
              : "例如:缺少关键的审批依据"
          }
          data-ocid="exceptions.description_textarea"
        />
      </Field>
      <Field
        id="exception-scope"
        label="生效范围"
        hint="该冲突或缺失影响的客户、品类或时间范围;留空表示未限定。"
      >
        <Input
          id="exception-scope"
          value={scope}
          onChange={(event) => setScope(event.target.value)}
          data-ocid="exceptions.scope_input"
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="exception-side-a"
          label={isConflict ? "甲方陈述(必填)" : "已知信息"}
        >
          <Textarea
            id="exception-side-a"
            rows={3}
            value={sideA}
            onChange={(event) => setSideA(event.target.value)}
            data-ocid="exceptions.side_a_textarea"
          />
        </Field>
        <Field
          id="exception-side-b"
          label={isConflict ? "乙方陈述(必填)" : "缺失内容"}
        >
          <Textarea
            id="exception-side-b"
            rows={3}
            value={sideB}
            onChange={(event) => setSideB(event.target.value)}
            data-ocid="exceptions.side_b_textarea"
          />
        </Field>
        <Field id="exception-evidence-a" label="甲方证据" hint={EVIDENCE_HINT}>
          <Textarea
            id="exception-evidence-a"
            rows={2}
            className="font-mono text-xs"
            value={evidenceA}
            onChange={(event) => setEvidenceA(event.target.value)}
            data-ocid="exceptions.evidence_a_textarea"
          />
        </Field>
        <Field id="exception-evidence-b" label="乙方证据" hint={EVIDENCE_HINT}>
          <Textarea
            id="exception-evidence-b"
            rows={2}
            className="font-mono text-xs"
            value={evidenceB}
            onChange={(event) => setEvidenceB(event.target.value)}
            data-ocid="exceptions.evidence_b_textarea"
          />
        </Field>
      </div>
      <div className="flex items-center gap-2">
        <Switch
          id="exception-blocking"
          checked={blocking}
          onCheckedChange={setBlocking}
          data-ocid="exceptions.blocking_switch"
        />
        <Label htmlFor="exception-blocking">
          阻断(处理完之前不得据此生成回复规则)
        </Label>
      </div>
      {missingSides && (
        <p className="text-xs text-muted-foreground">
          冲突项需要同时填写甲、乙双方陈述;系统不会自动选择多数一方。
        </p>
      )}
      {add.isError && (
        <p
          role="alert"
          className="text-sm text-destructive"
          data-ocid="exceptions.add_error_state"
        >
          {errorText(add.error)}
        </p>
      )}
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          data-ocid="exceptions.add_cancel_button"
        >
          {COMMON_LABEL.cancel}
        </Button>
        <Button
          type="submit"
          disabled={!valid || add.isPending}
          data-ocid="exceptions.add_submit_button"
        >
          {add.isPending ? "提交中…" : "登记异常"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function AddExceptionDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
        data-ocid="exceptions.add_dialog"
      >
        <DialogHeader>
          <DialogTitle>登记冲突或缺失</DialogTitle>
          <DialogDescription>
            记录互相矛盾的说法或缺失的关键信息,由人工拍板,不自动取多数。
          </DialogDescription>
        </DialogHeader>
        {open && <AddForm onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
