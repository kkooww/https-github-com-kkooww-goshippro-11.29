import type { Rule, RuleBranch, RuleInput } from "@/backend";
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
import { Textarea } from "@/components/ui/textarea";
import { useCreateRule, useUpdateRule } from "@/hooks/useKnowledge";
import {
  dateInputToTimestamp,
  errorText,
  timestampToDateInput,
} from "@/lib/format";
import { COMMON_LABEL } from "@/lib/labels";
import { Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Field, linesToList, listToLines } from "./common";

interface BranchDraft extends RuleBranch {
  key: string;
}

function parseCaseIds(text: string): bigint[] | null {
  const parts = text.split(/[,，\s]+/).filter((p) => p.length > 0);
  if (parts.some((p) => !/^\d+$/.test(p))) return null;
  return parts.map((p) => BigInt(p));
}

function RuleForm({ rule, onDone }: { rule?: Rule; onDone: () => void }) {
  const create = useCreateRule();
  const update = useUpdateRule();
  const counter = useRef(0);
  const nextKey = () => {
    counter.current += 1;
    return `branch-${counter.current}`;
  };
  const [topic, setTopic] = useState(rule?.topic ?? "");
  const [scope, setScope] = useState(rule?.customerScope ?? "");
  const [trigger, setTrigger] = useState(rule?.trigger ?? "");
  const [checks, setChecks] = useState(listToLines(rule?.requiredChecks ?? []));
  const [branches, setBranches] = useState<BranchDraft[]>(() =>
    (rule?.branches ?? []).map((b) => ({ ...b, key: nextKey() })),
  );
  const [missing, setMissing] = useState(rule?.missingInfoHandling ?? "");
  const [allowed, setAllowed] = useState(
    listToLines(rule?.allowedWording ?? []),
  );
  const [forbidden, setForbidden] = useState(
    listToLines(rule?.forbiddenWording ?? []),
  );
  const [escalation, setEscalation] = useState(rule?.escalationTarget ?? "");
  const [cases, setCases] = useState(
    (rule?.evidenceCaseIds ?? []).map((id) => id.toString()).join(", "),
  );
  const [effective, setEffective] = useState(
    timestampToDateInput(rule?.effectiveDate),
  );
  const [review, setReview] = useState(timestampToDateInput(rule?.reviewDate));
  const [expiry, setExpiry] = useState(timestampToDateInput(rule?.expiryDate));
  const [formError, setFormError] = useState<string | null>(null);
  const pending = create.isPending || update.isPending;
  const mutationError = create.error ?? update.error;

  function patchBranch(key: string, patch: Partial<RuleBranch>) {
    setBranches((prev) =>
      prev.map((b) => (b.key === key ? { ...b, ...patch } : b)),
    );
  }

  function submit() {
    const caseIds = parseCaseIds(cases);
    if (!topic.trim() || !scope.trim()) {
      setFormError("主题和客户范围不能为空(通用规则请填写「通用」)。");
      return;
    }
    if (caseIds === null || caseIds.length === 0) {
      setFormError("证据案例编号必填,多个编号用逗号分隔,例如 3, 8, 12。");
      return;
    }
    setFormError(null);
    const input: RuleInput = {
      topic: topic.trim(),
      customerScope: scope.trim(),
      trigger: trigger.trim(),
      requiredChecks: linesToList(checks),
      branches: branches
        .filter((b) => b.condition.trim() || b.action.trim())
        .map((b) => ({
          condition: b.condition.trim(),
          action: b.action.trim(),
        })),
      missingInfoHandling: missing.trim(),
      allowedWording: linesToList(allowed),
      forbiddenWording: linesToList(forbidden),
      escalationTarget: escalation.trim() || undefined,
      evidenceCaseIds: caseIds,
      effectiveDate: dateInputToTimestamp(effective),
      reviewDate: dateInputToTimestamp(review),
      expiryDate: dateInputToTimestamp(expiry),
    };
    const done = () => {
      toast.success(rule ? "规则已更新" : "规则已创建,状态为草稿");
      onDone();
    };
    if (rule) update.mutate({ id: rule.id, input }, { onSuccess: done });
    else create.mutate(input, { onSuccess: done });
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="rule-topic" label="主题">
          <Input
            id="rule-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            data-ocid="rules.form.topic_input"
          />
        </Field>
        <Field
          id="rule-scope"
          label="客户范围"
          hint="只对该客户生效;通用规则填「通用」"
        >
          <Input
            id="rule-scope"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            data-ocid="rules.form.scope_input"
          />
        </Field>
      </div>
      <Field id="rule-trigger" label="触发条件">
        <Textarea
          id="rule-trigger"
          rows={2}
          value={trigger}
          onChange={(e) => setTrigger(e.target.value)}
          data-ocid="rules.form.trigger_textarea"
        />
      </Field>
      <Field id="rule-checks" label="必查项" hint="每行一项">
        <Textarea
          id="rule-checks"
          rows={3}
          value={checks}
          onChange={(e) => setChecks(e.target.value)}
          data-ocid="rules.form.checks_textarea"
        />
      </Field>
      <fieldset
        className="space-y-2 rounded-md border p-3"
        data-ocid="rules.form.branches_section"
      >
        <legend className="px-1 text-xs font-medium">分支(条件 → 动作)</legend>
        {branches.length === 0 && (
          <p className="text-xs text-muted-foreground">尚未添加分支。</p>
        )}
        {branches.map((b, index) => (
          <div
            key={b.key}
            className="grid grid-cols-[1fr_1fr_auto] items-start gap-2"
            data-ocid={`rules.form.branch.${index + 1}`}
          >
            <Input
              aria-label={`分支 ${index + 1} 条件`}
              placeholder="条件"
              value={b.condition}
              onChange={(e) =>
                patchBranch(b.key, { condition: e.target.value })
              }
            />
            <Input
              aria-label={`分支 ${index + 1} 动作`}
              placeholder="动作"
              value={b.action}
              onChange={(e) => patchBranch(b.key, { action: e.target.value })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`删除分支 ${index + 1}`}
              data-ocid={`rules.form.delete_button.${index + 1}`}
              onClick={() =>
                setBranches((prev) => prev.filter((x) => x.key !== b.key))
              }
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-ocid="rules.form.add_branch_button"
          onClick={() =>
            setBranches((prev) => [
              ...prev,
              { key: nextKey(), condition: "", action: "" },
            ])
          }
        >
          <Plus className="size-4" aria-hidden="true" />
          添加分支
        </Button>
      </fieldset>
      <Field id="rule-missing" label="信息缺失时的处理">
        <Textarea
          id="rule-missing"
          rows={2}
          value={missing}
          onChange={(e) => setMissing(e.target.value)}
          data-ocid="rules.form.missing_textarea"
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="rule-allowed" label="可用措辞" hint="每行一条">
          <Textarea
            id="rule-allowed"
            rows={3}
            value={allowed}
            onChange={(e) => setAllowed(e.target.value)}
            data-ocid="rules.form.allowed_textarea"
          />
        </Field>
        <Field id="rule-forbidden" label="禁用措辞" hint="每行一条">
          <Textarea
            id="rule-forbidden"
            rows={3}
            value={forbidden}
            onChange={(e) => setForbidden(e.target.value)}
            data-ocid="rules.form.forbidden_textarea"
          />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="rule-escalation"
          label="升级对象"
          hint="需转人工时的负责人或角色"
        >
          <Input
            id="rule-escalation"
            value={escalation}
            onChange={(e) => setEscalation(e.target.value)}
            data-ocid="rules.form.escalation_input"
          />
        </Field>
        <Field id="rule-cases" label="证据案例编号" hint="必填,逗号分隔">
          <Input
            id="rule-cases"
            inputMode="numeric"
            value={cases}
            onChange={(e) => setCases(e.target.value)}
            data-ocid="rules.form.cases_input"
          />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field id="rule-effective" label="生效日期">
          <Input
            id="rule-effective"
            type="date"
            value={effective}
            onChange={(e) => setEffective(e.target.value)}
            data-ocid="rules.form.effective_input"
          />
        </Field>
        <Field id="rule-review" label="复核日期">
          <Input
            id="rule-review"
            type="date"
            value={review}
            onChange={(e) => setReview(e.target.value)}
            data-ocid="rules.form.review_input"
          />
        </Field>
        <Field id="rule-expiry" label="到期日期" hint="到期后立即不再检索">
          <Input
            id="rule-expiry"
            type="date"
            value={expiry}
            onChange={(e) => setExpiry(e.target.value)}
            data-ocid="rules.form.expiry_input"
          />
        </Field>
      </div>
      {(formError || mutationError) && (
        <p
          role="alert"
          className="text-sm text-destructive"
          data-ocid="rules.form.error_state"
        >
          {formError ?? errorText(mutationError)}
        </p>
      )}
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onDone}
          data-ocid="rules.form.cancel_button"
        >
          {COMMON_LABEL.cancel}
        </Button>
        <Button
          type="submit"
          disabled={pending}
          data-ocid="rules.form.submit_button"
        >
          {pending ? "保存中…" : COMMON_LABEL.save}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function RuleFormDialog({
  open,
  rule,
  onClose,
}: {
  open: boolean;
  rule?: Rule;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
        data-ocid="rules.form.dialog"
      >
        <DialogHeader>
          <DialogTitle>
            {rule ? `编辑规则 #${rule.id.toString()}` : "新建规则"}
          </DialogTitle>
          <DialogDescription>
            保存后规则进入草稿状态,提交审核并经管理员通过后才会被检索。
          </DialogDescription>
        </DialogHeader>
        <RuleForm rule={rule} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}
