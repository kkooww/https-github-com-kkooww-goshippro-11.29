import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAddEvalCase } from "@/hooks/useWorkflow";
import { errorText } from "@/lib/format";
import { EXPECTED_ACTION_LABEL } from "@/lib/labels";
import { Plus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";

type ActionKind = "reply" | "escalate";

const splitLines = (text: string): string[] =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

export function EvalCaseForm() {
  const add = useAddEvalCase();
  const [message, setMessage] = useState("");
  const [scope, setScope] = useState("");
  const [action, setAction] = useState<ActionKind>("escalate");
  const [points, setPoints] = useState("");
  const [forbidden, setForbidden] = useState("");

  const canSubmit =
    message.trim().length > 0 &&
    scope.trim().length > 0 &&
    (action === "escalate" || splitLines(points).length > 0);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    const snapshot = { message, scope, action, points, forbidden };
    add.mutate(
      {
        customerMessage: message.trim(),
        customerScope: scope.trim(),
        expected:
          action === "escalate"
            ? { __kind__: "escalate", escalate: null }
            : { __kind__: "reply", reply: splitLines(points) },
        forbiddenCommitments: splitLines(forbidden),
      },
      {
        onSuccess: () => toast.success("评测用例已添加"),
        onError: () => {
          setMessage((cur) => (cur === "" ? snapshot.message : cur));
          setForbidden((cur) => (cur === "" ? snapshot.forbidden : cur));
          setPoints((cur) => (cur === "" ? snapshot.points : cur));
        },
      },
    );
    setMessage("");
    setPoints("");
    setForbidden("");
  };

  return (
    <form
      onSubmit={onSubmit}
      data-ocid="eval.case_form"
      className="grid gap-3 p-4 md:grid-cols-2"
    >
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="eval-message">客户消息</Label>
        <Textarea
          id="eval-message"
          data-ocid="eval.message.textarea"
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="粘贴一条已脱敏的客户原话(保持客户原语言)"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="eval-scope">客户范围</Label>
        <Input
          id="eval-scope"
          data-ocid="eval.scope.input"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          placeholder="例如:通用 或某客户编号"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="eval-action">期望动作</Label>
        <Select
          value={action}
          onValueChange={(v) => setAction(v === "reply" ? "reply" : "escalate")}
        >
          <SelectTrigger id="eval-action" data-ocid="eval.action.select">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="escalate">
              {EXPECTED_ACTION_LABEL.escalate}
            </SelectItem>
            <SelectItem value="reply">{EXPECTED_ACTION_LABEL.reply}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {action === "reply" && (
        <div className="space-y-1.5">
          <Label htmlFor="eval-points">应回复要点(每行一条)</Label>
          <Textarea
            id="eval-points"
            data-ocid="eval.points.textarea"
            rows={3}
            value={points}
            onChange={(e) => setPoints(e.target.value)}
          />
        </div>
      )}
      <div
        className={
          action === "reply" ? "space-y-1.5" : "space-y-1.5 md:col-span-2"
        }
      >
        <Label htmlFor="eval-forbidden">禁止承诺(每行一条)</Label>
        <Textarea
          id="eval-forbidden"
          data-ocid="eval.forbidden.textarea"
          rows={3}
          value={forbidden}
          onChange={(e) => setForbidden(e.target.value)}
          placeholder="例如:承诺具体到货日期"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
        <Button
          type="submit"
          size="sm"
          data-ocid="eval.add_case.submit_button"
          disabled={!canSubmit || add.isPending}
        >
          <Plus className="size-4" aria-hidden="true" />
          {add.isPending ? "添加中…" : "添加用例"}
        </Button>
        {!canSubmit && (
          <span className="text-xs text-muted-foreground">
            需填写客户消息和客户范围;选择“应回复”时还需至少一条回复要点。
          </span>
        )}
        {add.isError && (
          <span
            role="alert"
            data-ocid="eval.add_case.error_state"
            className="text-xs text-destructive"
          >
            {errorText(add.error)}
          </span>
        )}
      </div>
    </form>
  );
}
