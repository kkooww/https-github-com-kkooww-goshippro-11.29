import { ReviewTarget } from "@/backend";
import type { KnowledgeStatus, Template } from "@/backend";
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
import {
  useRules,
  useSetTemplateStatus,
  useTemplates,
} from "@/hooks/useKnowledge";
import { errorText } from "@/lib/format";
import { CASE_STATUS_LABEL, COMMON_LABEL } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { toast } from "sonner";
import { ReviewDialog, type ReviewRequest } from "./ReviewDialog";
import { RowActions } from "./RowActions";
import { TemplateDetail } from "./TemplateDetail";
import { TemplateFormDialog } from "./TemplateFormDialog";
import { ExpiredMark, PAGE_SIZE, Pager, isLapsed } from "./common";

export function TemplatesTab({ isAdmin }: { isAdmin: boolean }) {
  const [offset, setOffset] = useState(0);
  const query = useTemplates({ offset, limit: PAGE_SIZE });
  const rules = useRules({ offset: 0, limit: 200 });
  const setStatus = useSetTemplateStatus();
  const [openId, setOpenId] = useState<bigint | null>(null);
  const [form, setForm] = useState<{ template?: Template } | null>(null);
  const [reviewing, setReviewing] = useState<ReviewRequest | null>(null);
  const [busyId, setBusyId] = useState<bigint | null>(null);

  const ruleById = useMemo(
    () => new Map((rules.data?.items ?? []).map((r) => [r.id.toString(), r])),
    [rules.data],
  );

  function changeStatus(template: Template, status: KnowledgeStatus) {
    setBusyId(template.id);
    setStatus.mutate(
      { id: template.id, status },
      {
        onSuccess: () => toast.success("模板状态已更新"),
        onError: (error) => toast.error(errorText(error)),
        onSettled: () => setBusyId(null),
      },
    );
  }

  return (
    <Panel
      title="回复模板"
      actions={
        <Button
          type="button"
          size="sm"
          data-ocid="templates.create_button"
          onClick={() => setForm({})}
        >
          <Plus className="size-4" aria-hidden="true" />
          新建模板
        </Button>
      }
    >
      <QueryBoundary
        query={query}
        isEmpty={(page) => page.items.length === 0}
        emptyTitle="还没有回复模板"
        emptyDescription="模板必须关联一条来源规则;缺失价格、状态等变量时只显示待填占位。"
      >
        {(page) => (
          <>
            <div className="overflow-x-auto">
              <Table data-ocid="templates.table">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8" />
                    <TableHead className="w-12">编号</TableHead>
                    <TableHead>来源规则</TableHead>
                    <TableHead>语言 / 渠道</TableHead>
                    <TableHead>适用状态</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead className="text-right">版本</TableHead>
                    <TableHead>必填变量</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {page.items.map((tpl, i) => {
                    const n = offset + i + 1;
                    const open = openId === tpl.id;
                    const rule = ruleById.get(tpl.ruleId.toString());
                    const lapsed =
                      isLapsed(tpl.status) ||
                      (rule !== undefined &&
                        isLapsed(rule.status, rule.expiryDate));
                    return (
                      <Fragment key={tpl.id.toString()}>
                        <TableRow
                          data-ocid={`templates.item.${n}`}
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
                              data-ocid={`templates.toggle.${n}`}
                              onClick={() => setOpenId(open ? null : tpl.id)}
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
                            #{tpl.id.toString()}
                          </TableCell>
                          <TableCell className="max-w-56">
                            <p className="truncate">
                              <span className="font-mono text-xs">
                                #{tpl.ruleId.toString()}
                              </span>{" "}
                              {rule ? rule.topic : "规则未找到"}
                            </p>
                            {rule && (
                              <p className="truncate text-xs text-muted-foreground">
                                {rule.customerScope}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {tpl.language} /{" "}
                            {tpl.channel || COMMON_LABEL.noValue}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {tpl.applicableStatus
                              ? CASE_STATUS_LABEL[tpl.applicableStatus]
                              : "不限"}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col items-start gap-1">
                              <KnowledgeStatusBadge status={tpl.status} />
                              {lapsed && <ExpiredMark />}
                            </div>
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            v{tpl.version.toString()}
                          </TableCell>
                          <TableCell className="max-w-48 truncate font-mono text-xs">
                            {tpl.requiredVariables.join("  ") ||
                              COMMON_LABEL.noValue}
                          </TableCell>
                          <TableCell>
                            <RowActions
                              status={tpl.status}
                              index={n}
                              prefix="templates"
                              isAdmin={isAdmin}
                              busy={busyId === tpl.id && setStatus.isPending}
                              onEdit={() => setForm({ template: tpl })}
                              onReview={() =>
                                setReviewing({
                                  target: ReviewTarget.template,
                                  id: tpl.id,
                                  title: `${tpl.language} · ${rule?.topic ?? `规则 #${tpl.ruleId.toString()}`}`,
                                })
                              }
                              onSetStatus={(s) => changeStatus(tpl, s)}
                            />
                          </TableCell>
                        </TableRow>
                        {open && (
                          <TableRow className="bg-muted/40 hover:bg-muted/40">
                            <TableCell colSpan={9}>
                              <TemplateDetail template={tpl} lapsed={lapsed} />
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
              prefix="templates"
            />
          </>
        )}
      </QueryBoundary>
      {form && (
        <TemplateFormDialog
          open
          template={form.template}
          onClose={() => setForm(null)}
        />
      )}
      <ReviewDialog request={reviewing} onClose={() => setReviewing(null)} />
    </Panel>
  );
}
