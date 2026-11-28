import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateInvite } from "@/hooks/useAccess";
import { errorText } from "@/lib/format";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";

const DAY_MS = 24 * 60 * 60 * 1000;

function defaultExpiry(): string {
  const d = new Date(Date.now() + 7 * DAY_MS);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function CreateInviteForm({
  onCreated,
}: {
  onCreated: (code: string) => void;
}) {
  const create = useCreateInvite();
  const [name, setName] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [expiry, setExpiry] = useState(defaultExpiry);
  const [formError, setFormError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const label = name.trim();
    if (!label) {
      setFormError("请填写链接名称");
      return;
    }
    let uses: bigint | null = null;
    if (maxUses.trim()) {
      const n = Number(maxUses);
      if (!Number.isInteger(n) || n < 1) {
        setFormError("使用次数须为不小于 1 的整数,留空表示不限");
        return;
      }
      uses = BigInt(n);
    }
    let expiresAt: bigint | null = null;
    if (expiry) {
      // Expire at the end of the chosen local day.
      const ms = new Date(`${expiry}T23:59:59`).getTime();
      if (Number.isNaN(ms) || ms <= Date.now()) {
        setFormError("过期时间须晚于当前时间,留空表示永不过期");
        return;
      }
      expiresAt = BigInt(ms) * 1_000_000n;
    }
    setFormError(null);
    create.mutate(
      { name: label, maxUses: uses, expiresAt },
      {
        onSuccess: (code) => {
          toast.success("邀请链接已创建");
          setName("");
          onCreated(code);
        },
        onError: (err) => setFormError(errorText(err)),
      },
    );
  };

  return (
    <form
      onSubmit={submit}
      data-ocid="access.invite_form"
      className="grid gap-3 border-b p-4 sm:grid-cols-[1fr_9rem_11rem_auto] sm:items-end"
    >
      <div className="space-y-1.5">
        <Label htmlFor="invite-name">链接名称</Label>
        <Input
          id="invite-name"
          value={name}
          maxLength={60}
          placeholder="例如:客服组审核员"
          data-ocid="access.invite_name_input"
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="invite-uses">可用次数</Label>
        <Input
          id="invite-uses"
          type="number"
          min={1}
          inputMode="numeric"
          value={maxUses}
          placeholder="不限"
          data-ocid="access.invite_uses_input"
          onChange={(e) => setMaxUses(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="invite-expiry">过期日期</Label>
        <Input
          id="invite-expiry"
          type="date"
          value={expiry}
          data-ocid="access.invite_expiry_input"
          onChange={(e) => setExpiry(e.target.value)}
        />
      </div>
      <Button
        type="submit"
        disabled={create.isPending}
        data-ocid="access.invite_submit_button"
      >
        {create.isPending ? "创建中…" : "创建邀请链接"}
      </Button>
      <div className="flex flex-wrap gap-2 sm:col-span-4">
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-ocid="access.invite_single_use_button"
          onClick={() => setMaxUses("1")}
        >
          仅限一次
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-ocid="access.invite_never_expire_button"
          onClick={() => setExpiry("")}
        >
          永不过期
        </Button>
        {formError && (
          <p
            role="alert"
            data-ocid="access.invite_error_state"
            className="w-full text-sm text-destructive"
          >
            {formError}
          </p>
        )}
      </div>
    </form>
  );
}
