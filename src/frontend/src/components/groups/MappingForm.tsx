import type { GroupMapping } from "@/backend";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpsertGroupMapping } from "@/hooks/usePluginData";
import { errorText } from "@/lib/format";
import { AlertCircle, AlertTriangle, Plus, Save } from "lucide-react";
import { useId, useState } from "react";
import type { FormEvent } from "react";
import { findByGroupName } from "./groupMapHelpers";

interface MappingFormProps {
  mappings: GroupMapping[];
  customers: string[];
  /** Present when editing an existing mapping. */
  editing?: GroupMapping;
  /** Called after a successful save. */
  onSaved?: () => void;
  onCancel?: () => void;
  /** Lets the add form jump to editing the mapping that already uses the name. */
  onEditExisting?: (mapping: GroupMapping) => void;
}

/** Add / edit form for one group-name → customer mapping. */
export function MappingForm({
  mappings,
  customers,
  editing,
  onSaved,
  onCancel,
  onEditExisting,
}: MappingFormProps) {
  const uid = useId();
  const listId = `${uid}-customers`;
  const [groupName, setGroupName] = useState(editing?.groupName ?? "");
  const [customerName, setCustomerName] = useState(editing?.customerName ?? "");
  const [error, setError] = useState<string | null>(null);
  const upsert = useUpsertGroupMapping();
  const prefix = editing ? "groupmap.edit" : "groupmap.add";

  const duplicate = findByGroupName(mappings, groupName, editing?.id);
  const canSubmit = groupName.trim() !== "" && customerName.trim() !== "";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    const name = groupName.trim();
    const customer = customerName.trim();
    setError(null);
    const keepKey =
      editing && editing.customerName.trim() === customer
        ? editing.customerKey
        : undefined;
    if (!editing) {
      setGroupName("");
      setCustomerName("");
    }
    upsert.mutate(
      {
        id: editing?.id,
        groupName: name,
        customerName: customer,
        customerKey: keepKey,
      },
      {
        onSuccess: () => onSaved?.(),
        onError: (e) => {
          setError(errorText(e));
          if (!editing) {
            setGroupName((cur) => (cur === "" ? name : cur));
            setCustomerName((cur) => (cur === "" ? customer : cur));
          }
        },
      },
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor={`${uid}-group`}>群名</Label>
        <Input
          id={`${uid}-group`}
          value={groupName}
          onChange={(e) => setGroupName(e.target.value)}
          placeholder="与 WhatsApp 群名称完全一致"
          autoComplete="off"
          data-ocid={`${prefix}.group_input`}
        />
      </div>
      {duplicate && (
        <div
          role="alert"
          data-ocid={`${prefix}.duplicate_warning`}
          className="flex gap-2 rounded-md border border-warning/40 bg-warning/10 p-2.5 text-sm"
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-warning"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-1">
            <p>
              该群名(忽略大小写与多余空格)已对应客户「
              <span className="font-medium">{duplicate.customerName}</span>
              」。一个群名只能对应一个客户,保存会被拒绝。
            </p>
            {onEditExisting && (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                data-ocid={`${prefix}.edit_existing_button`}
                onClick={() => onEditExisting(duplicate)}
              >
                改为编辑已有记录
              </Button>
            )}
          </div>
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor={`${uid}-customer`}>客户</Label>
        <Input
          id={`${uid}-customer`}
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder="选择已有客户,或直接输入"
          autoComplete="off"
          list={listId}
          data-ocid={`${prefix}.customer_input`}
        />
        <datalist id={listId}>
          {customers.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <p className="text-xs text-muted-foreground">
          候选来自案例、规则和模板中已有的客户范围,也可输入新客户名。
        </p>
      </div>
      {error && (
        <p
          role="alert"
          data-ocid={`${prefix}.error_state`}
          className="flex items-start gap-1.5 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{error}</span>
        </p>
      )}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            data-ocid={`${prefix}.cancel_button`}
          >
            取消
          </Button>
        )}
        <Button
          type="submit"
          disabled={!canSubmit || upsert.isPending}
          data-ocid={`${prefix}.submit_button`}
        >
          {editing ? (
            <Save className="size-4" aria-hidden="true" />
          ) : (
            <Plus className="size-4" aria-hidden="true" />
          )}
          {upsert.isPending ? "保存中…" : editing ? "保存修改" : "添加对应"}
        </Button>
      </div>
    </form>
  );
}
