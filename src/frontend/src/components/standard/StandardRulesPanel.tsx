import type { ConformanceDefinition } from "@/backend";
import { Panel } from "@/components/PageHeader";
import { MessagesSquare, Scale } from "lucide-react";
import { ConformanceBadge } from "./ConformanceBadge";

/** Chat general rules plus the three conformance level definitions. */
export function StandardRulesPanel({
  generalChatRules,
  conformanceLevels,
}: {
  generalChatRules: string[];
  conformanceLevels: ConformanceDefinition[];
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Panel
        title="聊天记录通用规则"
        className="lg:col-span-3"
        bodyClassName="p-4"
      >
        <div data-ocid="read_standard.chat_rules.section">
          {generalChatRules.length === 0 ? (
            <p className="text-sm text-muted-foreground">暂无通用规则。</p>
          ) : (
            <ol className="space-y-2">
              {generalChatRules.map((rule, index) => (
                <li
                  key={rule}
                  data-ocid={`read_standard.chat_rule.item.${index + 1}`}
                  className="flex gap-3 text-sm leading-relaxed"
                >
                  <span className="num mt-0.5 flex size-5 shrink-0 items-center justify-center rounded bg-secondary text-xs text-secondary-foreground">
                    {index + 1}
                  </span>
                  <span className="min-w-0 break-words">{rule}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
            <MessagesSquare className="size-3.5" aria-hidden="true" />
            适用于全部 13 类表格中的聊天消息记录
          </p>
        </div>
      </Panel>
      <Panel title="符合度等级" className="lg:col-span-2">
        <div data-ocid="read_standard.conformance.section">
          {conformanceLevels.map((item, index) => (
            <div
              key={item.level}
              data-ocid={`read_standard.conformance.item.${index + 1}`}
              className="flex flex-col gap-1.5 border-b px-4 py-3 last:border-b-0"
            >
              <ConformanceBadge
                level={item.level}
                label={item.labelZh}
                className="self-start"
              />
              <p className="text-sm leading-relaxed text-foreground/90">
                {item.definitionZh}
              </p>
            </div>
          ))}
          <p className="flex items-center gap-1.5 px-4 py-2.5 text-xs text-muted-foreground">
            <Scale className="size-3.5" aria-hidden="true" />
            检查报告按以上等级判定每份上传文件
          </p>
        </div>
      </Panel>
    </div>
  );
}
