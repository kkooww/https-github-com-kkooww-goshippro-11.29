import type { Template } from "@/backend";
import { COMMON_LABEL } from "@/lib/labels";
import { Detail, ExpiredMark, TemplateBody, TextList } from "./common";

export function TemplateDetail({
  template,
  lapsed,
}: {
  template: Template;
  lapsed: boolean;
}) {
  return (
    <div
      className="space-y-3 py-1"
      data-ocid={`templates.detail.${template.id.toString()}`}
    >
      {lapsed && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <ExpiredMark />
          该模板或其来源规则已过期,检索时不会返回。
        </p>
      )}
      <dl className="grid gap-3 lg:grid-cols-2">
        <Detail label={`回复草稿(${template.language})`}>
          <div className="rounded-md border bg-card p-2">
            <TemplateBody body={template.draftBody} />
          </div>
        </Detail>
        <Detail label="中文决策理由">
          {template.sample ? (
            <p className="whitespace-pre-wrap">{template.sample}</p>
          ) : (
            COMMON_LABEL.noValue
          )}
        </Detail>
        <Detail label="必填变量">
          {template.requiredVariables.length === 0 ? (
            COMMON_LABEL.noValue
          ) : (
            <span className="flex flex-wrap gap-1">
              {template.requiredVariables.map((v) => (
                <mark
                  key={v}
                  className="rounded-sm border border-dashed border-primary/60 bg-accent px-1 font-mono text-xs text-accent-foreground"
                >
                  {v} · 待填
                </mark>
              ))}
            </span>
          )}
        </Detail>
        <Detail label="信息缺失时的兜底回复">
          {template.fallback || COMMON_LABEL.noValue}
        </Detail>
        <Detail label="禁止作出的承诺">
          <TextList items={template.forbiddenCommitments} />
        </Detail>
      </dl>
    </div>
  );
}
