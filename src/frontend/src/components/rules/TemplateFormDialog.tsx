import { CaseStatus, type Template, type TemplateInput } from "@/backend";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  useCreateTemplate,
  useRules,
  useUpdateTemplate,
} from "@/hooks/useKnowledge";
import { errorText } from "@/lib/format";
import { CASE_STATUS_LABEL, COMMON_LABEL } from "@/lib/labels";
import { useState } from "react";
import { toast } from "sonner";
import { Field, linesToList, listToLines } from "./common";

const ANY_STATUS = "any";
const STATUSES = Object.values(CaseStatus);

function TemplateForm({
  template,
  onDone,
}: {
  template?: Template;
  onDone: () => void;
}) {
  const create = useCreateTemplate();
  const update = useUpdateTemplate();
  const rules = useRules({ offset: 0, limit: 200 });
  const [ruleId, setRuleId] = useState(
    template ? template.ruleId.toString() : "",
  );
  const [language, setLanguage] = useState(template?.language ?? "");
  const [channel, setChannel] = useState(template?.channel ?? "");
  const [status, setStatus] = useState<string>(
    template?.applicableStatus ?? ANY_STATUS,
  );
  const [variables, setVariables] = useState(
    listToLines(template?.requiredVariables ?? []),
  );
  const [body, setBody] = useState(template?.draftBody ?? "");
  const [sample, setSample] = useState(template?.sample ?? "");
  const [fallback, setFallback] = useState(template?.fallback ?? "");
  const [forbidden, setForbidden] = useState(
    listToLines(template?.forbiddenCommitments ?? []),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const pending = create.isPending || update.isPending;
  const mutationError = create.error ?? update.error;

  function submit() {
    if (ruleId === "" || !language.trim() || !body.trim()) {
      setFormError("必须选择来源规则,并填写语言和模板正文。");
      return;
    }
    setFormError(null);
    const input: TemplateInput = {
      ruleId: BigInt(ruleId),
      language: language.trim(),
      channel: channel.trim(),
      applicableStatus:
        status === ANY_STATUS ? undefined : (status as CaseStatus),
      requiredVariables: linesToList(variables),
      draftBody: body,
      sample: sample.trim(),
      fallback: fallback.trim(),
      forbiddenCommitments: linesToList(forbidden),
    };
    const done = () => {
      toast.success(template ? "模板已更新" : "模板已创建,状态为草稿");
      onDone();
    };
    if (template)
      update.mutate({ id: template.id, input }, { onSuccess: done });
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
      <Field
        id="tpl-rule"
        label="来源规则"
        hint={rules.isError ? errorText(rules.error) : undefined}
      >
        <Select value={ruleId} onValueChange={setRuleId}>
          <SelectTrigger
            id="tpl-rule"
            data-ocid="rules.template_form.rule_select"
          >
            <SelectValue
              placeholder={rules.isLoading ? COMMON_LABEL.loading : "选择规则"}
            />
          </SelectTrigger>
          <SelectContent>
            {(rules.data?.items ?? []).map((r) => (
              <SelectItem key={r.id.toString()} value={r.id.toString()}>
                #{r.id.toString()} · {r.topic}({r.customerScope})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field id="tpl-language" label="语言" hint="客户的原始语言">
          <Input
            id="tpl-language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            data-ocid="rules.template_form.language_input"
          />
        </Field>
        <Field id="tpl-channel" label="渠道">
          <Input
            id="tpl-channel"
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            data-ocid="rules.template_form.channel_input"
          />
        </Field>
        <Field id="tpl-status" label="适用状态">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger
              id="tpl-status"
              data-ocid="rules.template_form.status_select"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY_STATUS}>不限状态</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {CASE_STATUS_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field
        id="tpl-vars"
        label="必填变量"
        hint="每行一个,例如 {price}、{status}。价格、状态等变量不设默认值,缺失时显示为待填占位"
      >
        <Textarea
          id="tpl-vars"
          rows={2}
          value={variables}
          onChange={(e) => setVariables(e.target.value)}
          data-ocid="rules.template_form.variables_textarea"
        />
      </Field>
      <Field
        id="tpl-body"
        label="回复草稿(客户原始语言)"
        hint="变量用 {名称} 书写,不要填入具体价格或状态"
      >
        <Textarea
          id="tpl-body"
          rows={5}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          data-ocid="rules.template_form.body_textarea"
        />
      </Field>
      <Field id="tpl-sample" label="中文决策理由">
        <Textarea
          id="tpl-sample"
          rows={3}
          value={sample}
          onChange={(e) => setSample(e.target.value)}
          data-ocid="rules.template_form.rationale_textarea"
        />
      </Field>
      <Field id="tpl-fallback" label="信息缺失时的兜底回复">
        <Textarea
          id="tpl-fallback"
          rows={2}
          value={fallback}
          onChange={(e) => setFallback(e.target.value)}
          data-ocid="rules.template_form.fallback_textarea"
        />
      </Field>
      <Field id="tpl-forbidden" label="禁止作出的承诺" hint="每行一条">
        <Textarea
          id="tpl-forbidden"
          rows={2}
          value={forbidden}
          onChange={(e) => setForbidden(e.target.value)}
          data-ocid="rules.template_form.forbidden_textarea"
        />
      </Field>
      {(formError || mutationError) && (
        <p
          role="alert"
          className="text-sm text-destructive"
          data-ocid="rules.template_form.error_state"
        >
          {formError ?? errorText(mutationError)}
        </p>
      )}
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onDone}
          data-ocid="rules.template_form.cancel_button"
        >
          {COMMON_LABEL.cancel}
        </Button>
        <Button
          type="submit"
          disabled={pending}
          data-ocid="rules.template_form.submit_button"
        >
          {pending ? "保存中…" : COMMON_LABEL.save}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TemplateFormDialog({
  open,
  template,
  onClose,
}: {
  open: boolean;
  template?: Template;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
        data-ocid="rules.template_form.dialog"
      >
        <DialogHeader>
          <DialogTitle>
            {template ? `编辑模板 #${template.id.toString()}` : "新建模板"}
          </DialogTitle>
          <DialogDescription>
            模板只作为草稿记录和复制,不会发送给客户。
          </DialogDescription>
        </DialogHeader>
        <TemplateForm template={template} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}
