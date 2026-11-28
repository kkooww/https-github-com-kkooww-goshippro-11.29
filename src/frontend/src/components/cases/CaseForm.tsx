import type { Case, CaseDraft } from "@/backend";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSubmitCase, useUpdateCase } from "@/hooks/useKnowledge";
import { errorText } from "@/lib/format";
import { CASE_STATUS_LABEL, RISK_LABEL } from "@/lib/labels";
import { Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { AreaField, FormSection, TextField } from "./CaseFormFields";
import { DraftAssist } from "./DraftAssist";
import { PrivacyAlert } from "./PrivacyAlert";
import {
  type CaseFormState,
  caseToForm,
  draftToForm,
  emptyForm,
  formToInput,
  newEvidenceRow,
  validateForm,
} from "./caseFormModel";

function EnumSelect<T extends string>({
  label,
  value,
  onChange,
  labels,
  ocid,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  labels: Record<T, string>;
  ocid: string;
}) {
  return (
    <div>
      <span className="mb-1 block text-xs font-medium">{label}</span>
      <Select value={value} onValueChange={(v) => onChange(v as T)}>
        <SelectTrigger className="w-full" data-ocid={ocid} aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(labels) as T[]).map((k) => (
            <SelectItem key={k} value={k}>
              {labels[k]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function CaseForm({
  existing,
  onClose,
}: {
  existing: Case | null;
  onClose: () => void;
}) {
  const [f, setF] = useState<CaseFormState>(() =>
    existing ? caseToForm(existing) : emptyForm(),
  );
  const [savedId, setSavedId] = useState<bigint | null>(null);
  const [flags, setFlags] = useState<string[]>([]);
  const [invalid, setInvalid] = useState<string | null>(null);
  const submit = useSubmitCase();
  const update = useUpdateCase();
  const pending = submit.isPending || update.isPending;
  const failure = submit.error ?? update.error;
  const targetId = existing?.id ?? savedId;

  const set = <K extends keyof CaseFormState>(k: K, v: CaseFormState[K]) =>
    setF((prev) => ({ ...prev, [k]: v }));

  const setEvidence = (uid: string, key: "groupRef" | "messageId", v: string) =>
    setF((prev) => ({
      ...prev,
      evidence: prev.evidence.map((e) =>
        e.uid === uid ? { ...e, [key]: v } : e,
      ),
    }));

  const loadDraft = (draft: CaseDraft, defaultOwner?: string) => {
    setF(draftToForm(draft.input, defaultOwner));
    setInvalid(null);
  };

  const onSaved = (id: bigint, flagged: boolean, issues: string[]) => {
    setSavedId(id);
    setFlags(issues);
    if (flagged) {
      toast.warning("案例已保存,但命中隐私标记,不会进入可检索层");
    } else {
      toast.success(`案例 #${id.toString()} 已保存`);
      onClose();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const problem = validateForm(f);
    setInvalid(problem);
    if (problem) return;
    const input = formToInput(f);
    const opts = {
      onSuccess: (r: {
        id: bigint;
        flagged: boolean;
        privacyFlags: string[];
      }) => onSaved(r.id, r.flagged, r.privacyFlags),
    };
    if (targetId === null) submit.mutate(input, opts);
    else update.mutate({ id: targetId, input }, opts);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" data-ocid="cases.form">
      <PrivacyAlert flags={flags} saved />
      {targetId === null && <DraftAssist onLoad={loadDraft} />}
      <p className="text-xs text-muted-foreground">
        请只填写已脱敏内容。链接和命令文字按纯文本保存,不会被执行或打开。
      </p>

      <FormSection title="基本信息">
        <TextField
          id="cf-topic"
          label="主题"
          required
          value={f.topic}
          onChange={(v) => set("topic", v)}
          ocid="cases.form.topic_input"
        />
        <TextField
          id="cf-scope"
          label="客户范围"
          required
          value={f.customerScope}
          onChange={(v) => set("customerScope", v)}
          ocid="cases.form.scope_input"
        />
        <TextField
          id="cf-customer"
          label="客户标识(脱敏)"
          value={f.customerKey}
          onChange={(v) => set("customerKey", v)}
          ocid="cases.form.customer_input"
        />
        <TextField
          id="cf-lang"
          label="客户语言"
          value={f.language}
          onChange={(v) => set("language", v)}
          placeholder="如 en、es"
          ocid="cases.form.language_input"
        />
        <EnumSelect
          label="状态"
          value={f.status}
          onChange={(v) => set("status", v)}
          labels={CASE_STATUS_LABEL}
          ocid="cases.form.status_select"
        />
        <EnumSelect
          label="风险"
          value={f.risk}
          onChange={(v) => set("risk", v)}
          labels={RISK_LABEL}
          ocid="cases.form.risk_select"
        />
        <TextField
          id="cf-start"
          label="开始日期"
          type="date"
          value={f.startDate}
          onChange={(v) => set("startDate", v)}
          ocid="cases.form.start_input"
        />
        <TextField
          id="cf-end"
          label="结束日期"
          type="date"
          value={f.endDate}
          onChange={(v) => set("endDate", v)}
          ocid="cases.form.end_input"
        />
        <TextField
          id="cf-tags"
          label="标签(逗号分隔)"
          required
          className="sm:col-span-2"
          value={f.tags}
          onChange={(v) => set("tags", v)}
          ocid="cases.form.tags_input"
        />
      </FormSection>

      <FormSection title="事件内容" hint="多条内容每行一条。">
        <AreaField
          id="cf-intent"
          label="客户原始诉求"
          value={f.customerIntent}
          onChange={(v) => set("customerIntent", v)}
          ocid="cases.form.intent_textarea"
        />
        <AreaField
          id="cf-facts"
          label="当时已知事实"
          value={f.knownFacts}
          onChange={(v) => set("knownFacts", v)}
          ocid="cases.form.facts_textarea"
        />
        <AreaField
          id="cf-actions"
          label="内部动作"
          value={f.internalActions}
          onChange={(v) => set("internalActions", v)}
          ocid="cases.form.actions_textarea"
        />
        <AreaField
          id="cf-reply"
          label="原对客回复要点"
          value={f.replyPoints}
          onChange={(v) => set("replyPoints", v)}
          ocid="cases.form.reply_textarea"
        />
        <AreaField
          id="cf-outcome"
          label="后续反馈与结果"
          value={f.outcome}
          onChange={(v) => set("outcome", v)}
          ocid="cases.form.outcome_textarea"
        />
        <AreaField
          id="cf-closure"
          label="关闭依据"
          rows={2}
          value={f.closureEvidence}
          onChange={(v) => set("closureEvidence", v)}
          ocid="cases.form.closure_textarea"
        />
      </FormSection>

      <FormSection
        title="四类角色"
        hint="载入草稿时已按人员表和群成员表预填,可直接修改;不确定时留空,将显示为“未知”。"
      >
        <TextField
          id="cf-r1"
          label="发言人角色"
          value={f.speakerRole}
          onChange={(v) => set("speakerRole", v)}
          ocid="cases.form.speaker_input"
        />
        <TextField
          id="cf-r2"
          label="事项负责人"
          value={f.itemOwner}
          onChange={(v) => set("itemOwner", v)}
          ocid="cases.form.owner_input"
        />
        <TextField
          id="cf-r3"
          label="对客回复人"
          value={f.customerFacingReplier}
          onChange={(v) => set("customerFacingReplier", v)}
          ocid="cases.form.replier_input"
        />
        <TextField
          id="cf-r4"
          label="有权拍板人"
          value={f.authorisedDecisionMaker}
          onChange={(v) => set("authorisedDecisionMaker", v)}
          ocid="cases.form.decider_input"
        />
      </FormSection>

      <fieldset
        className="space-y-2 rounded-md border p-3"
        data-ocid="cases.form.evidence"
      >
        <legend className="px-1 font-display text-sm font-semibold">
          来源引用 <span className="text-destructive">*</span>
        </legend>
        <p className="text-xs text-muted-foreground">
          只填写群引用与消息 ID 引用,不要粘贴原文。
        </p>
        {f.evidence.map((row, i) => (
          <div
            key={row.uid}
            className="flex items-end gap-2"
            data-ocid={`cases.form.evidence_row.${i + 1}`}
          >
            <TextField
              id={`${row.uid}-g`}
              label="群引用"
              className="flex-1"
              value={row.groupRef}
              onChange={(v) => setEvidence(row.uid, "groupRef", v)}
              ocid={`cases.form.group_input.${i + 1}`}
            />
            <TextField
              id={`${row.uid}-m`}
              label="消息 ID 引用"
              className="flex-1"
              value={row.messageId}
              onChange={(v) => setEvidence(row.uid, "messageId", v)}
              ocid={`cases.form.message_input.${i + 1}`}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="删除这条引用"
              disabled={f.evidence.length === 1}
              onClick={() =>
                setF((p) => ({
                  ...p,
                  evidence: p.evidence.filter((e) => e.uid !== row.uid),
                }))
              }
              data-ocid={`cases.form.evidence_delete_button.${i + 1}`}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            setF((p) => ({ ...p, evidence: [...p.evidence, newEvidenceRow()] }))
          }
          data-ocid="cases.form.evidence_add_button"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          添加引用
        </Button>
      </fieldset>

      <FormSection title="质量评分" hint="0–100 的整数。">
        <TextField
          id="cf-s1"
          label="证据"
          type="number"
          min={0}
          max={100}
          value={f.scoreEvidence}
          onChange={(v) => set("scoreEvidence", v)}
          ocid="cases.form.score_evidence_input"
        />
        <TextField
          id="cf-s2"
          label="完整度"
          type="number"
          min={0}
          max={100}
          value={f.scoreCompleteness}
          onChange={(v) => set("scoreCompleteness", v)}
          ocid="cases.form.score_completeness_input"
        />
        <TextField
          id="cf-s3"
          label="复用价值"
          type="number"
          min={0}
          max={100}
          value={f.scoreReuse}
          onChange={(v) => set("scoreReuse", v)}
          ocid="cases.form.score_reuse_input"
        />
      </FormSection>

      {invalid && (
        <p
          role="alert"
          className="text-sm text-destructive"
          data-ocid="cases.form.error_state"
        >
          {invalid}
        </p>
      )}
      {failure && (
        <p
          role="alert"
          className="text-sm text-destructive"
          data-ocid="cases.form.error_state"
        >
          保存失败:{errorText(failure)}
        </p>
      )}
      <div className="flex justify-end gap-2 border-t pt-3">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          data-ocid="cases.form.cancel_button"
        >
          {savedId === null ? "取消" : "关闭"}
        </Button>
        <Button
          type="submit"
          disabled={pending}
          data-ocid="cases.form.submit_button"
        >
          {pending ? "保存中…" : targetId === null ? "创建案例" : "保存修改"}
        </Button>
      </div>
    </form>
  );
}
