import { KnowledgeStatus } from "@/backend";
import { Panel } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSearchKnowledge } from "@/hooks/useKnowledge";
import { COMMON_LABEL } from "@/lib/labels";
import { Search } from "lucide-react";
import { useState } from "react";
import { Field, TemplateBody, isLapsed } from "./common";

interface Submitted {
  customerScope: string;
  topic: string | null;
  keyword: string;
}

export function KnowledgeSearch() {
  const [scope, setScope] = useState("");
  const [topic, setTopic] = useState("");
  const [keyword, setKeyword] = useState("");
  const [submitted, setSubmitted] = useState<Submitted>({
    customerScope: "",
    topic: null,
    keyword: "",
  });
  const active = submitted.customerScope !== "";
  const query = useSearchKnowledge(submitted, active);
  const scopeMissing = scope.trim() === "";

  function run() {
    if (scopeMissing) return;
    setSubmitted({
      customerScope: scope.trim(),
      topic: topic.trim() || null,
      keyword: keyword.trim(),
    });
  }

  const rules = (query.data?.rules ?? []).filter(
    (r) =>
      r.status === KnowledgeStatus.approved &&
      !isLapsed(r.status, r.expiryDate),
  );
  const templates = (query.data?.templates ?? []).filter(
    (t) => t.status === KnowledgeStatus.approved,
  );
  const cases = query.data?.cases ?? [];
  const none = rules.length + templates.length + cases.length === 0;

  return (
    <Panel title="知识检索" bodyClassName="space-y-3 p-4">
      <p className="text-xs text-muted-foreground">
        必须先指定客户范围。只返回已通过且未过期的内容;草稿、待审、已暂停和已过期条目不会出现。
      </p>
      <form
        className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1.5fr_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          run();
        }}
      >
        <Field id="search-scope" label="客户范围(必填)">
          <Input
            id="search-scope"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            placeholder="客户名称或「通用」"
            data-ocid="rules.search.scope_input"
          />
        </Field>
        <Field id="search-topic" label="主题(选填)">
          <Input
            id="search-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            data-ocid="rules.search.topic_input"
          />
        </Field>
        <Field id="search-keyword" label="关键词">
          <Input
            id="search-keyword"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            data-ocid="rules.search_input"
          />
        </Field>
        <Button
          type="submit"
          disabled={scopeMissing}
          data-ocid="rules.search.submit_button"
        >
          <Search className="size-4" aria-hidden="true" />
          {COMMON_LABEL.search}
        </Button>
      </form>
      {scopeMissing && (
        <p
          className="text-xs text-muted-foreground"
          data-ocid="rules.search.hint"
        >
          请先填写客户范围,再执行检索。
        </p>
      )}
      {active && (
        <div className="rounded-md border" data-ocid="rules.search.results">
          {query.isLoading && <LoadingState rows={3} />}
          {query.isError && (
            <ErrorState
              error={query.error}
              onRetry={() => void query.refetch()}
            />
          )}
          {query.data && none && (
            <EmptyState
              title="没有匹配的已通过内容"
              description="换一个关键词或客户范围再试。"
            />
          )}
          {query.data && !none && (
            <div className="divide-y">
              {rules.map((r) => (
                <article
                  key={`rule-${r.id}`}
                  className="space-y-0.5 p-3 text-sm"
                >
                  <p className="font-medium">
                    规则 #{r.id.toString()} · {r.topic}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      {r.customerScope}
                    </span>
                  </p>
                  <p className="text-muted-foreground">{r.trigger}</p>
                </article>
              ))}
              {templates.map((t) => (
                <article key={`tpl-${t.id}`} className="space-y-1 p-3 text-sm">
                  <p className="font-medium">
                    模板 #{t.id.toString()} · {t.language}
                  </p>
                  <TemplateBody body={t.draftBody} />
                </article>
              ))}
              {cases.map((c) => (
                <article
                  key={`case-${c.id}`}
                  className="space-y-0.5 p-3 text-sm"
                >
                  <p className="font-medium">
                    案例 #{c.id.toString()} · {c.topic}
                  </p>
                  <p className="text-muted-foreground">{c.outcome}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
