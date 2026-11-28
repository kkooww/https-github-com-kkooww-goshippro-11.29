import type { Rule } from "@/backend";
import { formatDateTime } from "@/lib/format";
import { shortPrincipal } from "@/lib/format";
import { COMMON_LABEL } from "@/lib/labels";
import { Detail, ExpiredMark, TextList } from "./common";

export function RuleDetail({ rule, lapsed }: { rule: Rule; lapsed: boolean }) {
  return (
    <div
      className="space-y-3 py-1"
      data-ocid={`rules.detail.${rule.id.toString()}`}
    >
      {lapsed && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <ExpiredMark />
          该规则已过期,检索时不会返回,也不能用于影子回复。
        </p>
      )}
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="触发条件">{rule.trigger || COMMON_LABEL.noValue}</Detail>
        <Detail label="必查项">
          <TextList items={rule.requiredChecks} />
        </Detail>
        <Detail label="分支(条件 → 动作)">
          {rule.branches.length === 0 ? (
            COMMON_LABEL.noValue
          ) : (
            <ul className="space-y-0.5">
              {rule.branches.map((b) => (
                <li key={`${b.condition}→${b.action}`}>
                  {b.condition} <span className="text-muted-foreground">→</span>{" "}
                  {b.action}
                </li>
              ))}
            </ul>
          )}
        </Detail>
        <Detail label="信息缺失时的处理">
          {rule.missingInfoHandling || COMMON_LABEL.noValue}
        </Detail>
        <Detail label="可用措辞">
          <TextList items={rule.allowedWording} />
        </Detail>
        <Detail label="禁用措辞">
          <TextList items={rule.forbiddenWording} />
        </Detail>
        <Detail label="升级对象">
          {rule.escalationTarget ?? COMMON_LABEL.noValue}
        </Detail>
        <Detail label="证据案例编号">
          {rule.evidenceCaseIds.length === 0 ? (
            COMMON_LABEL.noValue
          ) : (
            <span className="font-mono text-xs">
              {rule.evidenceCaseIds.map((id) => `#${id.toString()}`).join("  ")}
            </span>
          )}
        </Detail>
        <Detail label="审批人">
          {rule.approver ? (
            <span className="font-mono text-xs">
              {shortPrincipal(rule.approver.toText())}
            </span>
          ) : (
            "尚未审批"
          )}
        </Detail>
        <Detail label="日期">
          <span className="font-mono text-xs">
            生效 {formatDateTime(rule.effectiveDate)}
            <br />
            复核 {formatDateTime(rule.reviewDate)}
            <br />
            到期 {formatDateTime(rule.expiryDate)}
          </span>
        </Detail>
      </dl>
    </div>
  );
}
