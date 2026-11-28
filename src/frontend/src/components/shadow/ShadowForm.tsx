import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Send } from "lucide-react";
import { type FormEvent, useState } from "react";

export function ShadowForm({
  pending,
  paused,
  onSubmit,
}: {
  pending: boolean;
  paused: boolean;
  onSubmit: (customerMessage: string, customerScope: string) => void;
}) {
  const [message, setMessage] = useState("");
  const [scope, setScope] = useState("");

  const canSubmit = message.trim().length > 0 && !pending && !paused;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit(message.trim(), scope.trim());
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 p-4"
      data-ocid="shadow.form"
    >
      <div className="space-y-1.5">
        <Label htmlFor="shadow-message">客户消息</Label>
        <Textarea
          id="shadow-message"
          data-ocid="shadow.message.textarea"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={6}
          placeholder="粘贴客户发来的原文消息(任意语言)"
          disabled={pending}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="shadow-scope">客户范围</Label>
        <Input
          id="shadow-scope"
          data-ocid="shadow.scope.input"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          placeholder="例如:客户名称或客户群标识(可留空)"
          disabled={pending}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          data-ocid="shadow.submit_button"
          disabled={!canSubmit}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
          {pending ? "正在生成…" : "生成影子回复"}
        </Button>
        {paused && (
          <span className="text-sm text-muted-foreground">
            影子回复已暂停,需管理员恢复后才能生成。
          </span>
        )}
        {!paused && message.trim().length === 0 && (
          <span className="text-sm text-muted-foreground">
            请先填写客户消息。
          </span>
        )}
      </div>
    </form>
  );
}
