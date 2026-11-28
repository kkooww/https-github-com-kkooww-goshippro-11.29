import type { KnowledgeStatus, Rule } from "@/backend";
import { ReviewTarget } from "@/backend";
import { KnowledgeStatusBadge } from "@/components/Badges";
import { Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useRules, useSetRuleStatus } from "@/hooks/useKnowledge";
import { errorText, formatDate } from "@/lib/format";
import { COMMON_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { Fragment, useState } from "react";
import { toast } from "sonner";
import { ReviewDialog, type ReviewRequest } from "./ReviewDialog";
import { RowActions } from "./RowActions";
import { RuleDetail } from "./RuleDetail";
import { RuleFormDialog } from "./RuleFormDialog";
import { ExpiredMark, PAGE_SIZE, Pager, isLapsed } from "./common";

export function RulesTab({ isAdmin }: { isAdmin: boolean }) {
  const [offset, setOffset] = useState(0);
  const query = useRules({ offset, limit: PAGE_SIZE });
  const setStatus = useSetRuleStatus();
  const [openId, setOpenId] = useState<bigint | null>(null);
  const [form, setForm] = useState<{ rule?: Rule } | null>(null);
  const [reviewing, setReviewing] = useState<ReviewRequest | null>(null);
  const [busyId, setBusyId] = useState<bigint | null>(null);

  function changeStatus(rule: Rule, status: KnowledgeStatus) {
    setBusyId(rule.id);
    setStatus.mutate(
      { id: rule.id, status },
      {
        onSuccess: () => toast.success("规则状态已更新"),
        onError: (error) => toast.error(errorText(error)),
        onSettled: () => setBusyId(null),
      },
    );
  }

  return (
    <Panel
      title="规则库"
      actions={
        <Button
          type="button"
          size="sm"
          data-ocid="rules.create_button"
          onClick={() => setForm({})}
        >
          <Plus className="size-4" aria-hidden="true" />
          新建规则
        </Button>
      }
    >
      <QueryBoundary
        query={query}
        isEmpty={(page) => page.items.length === 0}
        emptyTitle="还没有规则"
        emptyDescription="规则由已审核案例沉淀而来,新建后进入草稿,经管理员审批才会被检索。"
      >
        {(page) => (
          <>
            <div className="overflow-x-auto">
              <Table data-ocid="rules.table">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8" />
                    <TableHead className="w-12">编号</TableHead>
                    <TableHead>主题 / 触发</TableHead>
                    <TableHead>客户范围</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead className="text-right">版本</TableHead>
                    <TableHead>生效 / 复核 / 到期</TableHead>
                    <TableHead>升级对象</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {page.items.map((rule, i) => {
                    const open = openId === rule.id;
                    const lapsed = isLapsed(rule.status, rule.expiryDate);
                    return (
                      <Fragment key={rule.id.toString()}>
                        <TableRow
                          data-ocid={`rules.item.${offset + i + 1}`}
                          className={cn(lapsed && "text-muted-foreground")}
                        >
                          <TableCell>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-6"
                              aria-expanded={open}
                              aria-label={open ? "收起详情" : "展开详情"}
                              data-ocid={`rules.toggle.${offset + i + 1}`}
                              onClick={() => setOpenId(open ? null : rule.id)}
                            >
                              {open ? (
                                <ChevronDown
                                  className="size-4"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ChevronRight
                                  className="size-4"
                                  aria-hidden="true"
                                />
                              )}
                            </Button>
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            #{rule.id.toString()}
                          </TableCell>
                          <TableCell className="max-w-72">
                            <p className="truncate font-medium">{rule.topic}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {rule.trigger || COMMON_LABEL.noValue}
                            </p>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {rule.customerScope}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col items-start gap-1">
                              <KnowledgeStatusBadge status={rule.status} />
                              {lapsed && <ExpiredMark />}
                            </div>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            v{rule.version.toString()}
                          </TableCell>
                          <TableCell className="whitespace-nowrap font-mono text-xs">
                            {formatDate(rule.effectiveDate)} /{" "}
                            {formatDate(rule.reviewDate)} /{" "}
                            {formatDate(rule.expiryDate)}
                          </TableCell>
                          <TableCell className="max-w-40 truncate">
                            {rule.escalationTarget ?? COMMON_LABEL.noValue}
                          </TableCell>
                          <TableCell>
                            <RowActions
                              status={rule.status}
                              index={offset + i + 1}
                              prefix="rules"
                              isAdmin={isAdmin}
                              busy={busyId === rule.id && setStatus.isPending}
                              onEdit={() => setForm({ rule })}
                              onReview={() =>
                                setReviewing({
                                  target: ReviewTarget.rule,
                                  id: rule.id,
                                  title: `${rule.topic}(${rule.customerScope})`,
                                })
                              }
                              onSetStatus={(s) => changeStatus(rule, s)}
                            />
                          </TableCell>
                        </TableRow>
                        {open && (
                          <TableRow className="bg-muted/40 hover:bg-muted/40">
                            <TableCell colSpan={9}>
                              <RuleDetail rule={rule} lapsed={lapsed} />
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <Pager
              offset={offset}
              total={Number(page.total)}
              onChange={setOffset}
              prefix="rules"
            />
          </>
        )}
      </QueryBoundary>
      {form && (
        <RuleFormDialog open rule={form.rule} onClose={() => setForm(null)} />
      )}
      <ReviewDialog request={reviewing} onClose={() => setReviewing(null)} />
    </Panel>
  );
}
