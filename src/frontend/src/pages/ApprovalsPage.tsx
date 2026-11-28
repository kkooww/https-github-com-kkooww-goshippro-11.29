import { type BatchApproveResult, ReplyOptionStatus } from "@/backend";
import { PageHeader, Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { BatchResultNotice } from "@/components/approvals/BatchResultNotice";
import { ReplyOptionCard } from "@/components/approvals/ReplyOptionCard";
import {
  STATUS_FILTERS,
  type StatusFilter,
  isBatchSelectable,
} from "@/components/approvals/approvalRules";
import { Pager } from "@/components/eval/Pager";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useBatchApproveReplyOptions,
  useGroupMappingViews,
  useReplyOptionsPage,
} from "@/hooks/usePipeline";
import { errorText, formatCount } from "@/lib/format";
import { DEFAULT_PAGE_SIZE } from "@/lib/types";
import { Link } from "@tanstack/react-router";
import { CheckCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const ALL_GROUPS = "all";

/** 回复审批: review auto-generated reply options one by one or in batches. */
export default function ApprovalsPage() {
  const [status, setStatus] = useState<StatusFilter>(
    ReplyOptionStatus.pendingReview,
  );
  const [group, setGroup] = useState<string>(ALL_GROUPS);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [batchResult, setBatchResult] = useState<BatchApproveResult | null>(
    null,
  );

  const page = useReplyOptionsPage(
    BigInt(offset),
    BigInt(DEFAULT_PAGE_SIZE),
    status === "all" ? null : status,
    group === ALL_GROUPS ? null : group,
  );
  const groups = useGroupMappingViews();
  const batch = useBatchApproveReplyOptions();

  const groupNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const view of groups.data ?? []) {
      if (view.groupRef) map.set(view.groupRef, view.mapping.groupName);
    }
    return map;
  }, [groups.data]);

  const items = page.data?.items ?? [];
  const selectable = items.filter(isBatchSelectable);
  const selectedIds = selectable
    .filter((o) => selected.has(o.id.toString()))
    .map((o) => o.id);
  const allSelected =
    selectable.length > 0 && selectedIds.length === selectable.length;

  function resetView() {
    setOffset(0);
    setSelected(new Set());
  }

  function toggle(id: bigint, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id.toString());
      else next.delete(id.toString());
      return next;
    });
  }

  function toggleAll(checked: boolean) {
    setSelected(
      checked ? new Set(selectable.map((o) => o.id.toString())) : new Set(),
    );
  }

  function approveSelected() {
    const ids = selectedIds;
    batch.mutate(ids, {
      onSuccess: (result) => {
        setBatchResult(result);
        setSelected(new Set());
        toast.success(
          `已批准 ${formatCount(result.approved.length)} 条回复选项`,
        );
      },
      onError: (error) => toast.error(`批量批准失败:${errorText(error)}`),
    });
  }

  return (
    <div data-ocid="approvals.page" className="space-y-4">
      <PageHeader
        title="回复审批"
        description="自动生成的回复选项在这里审批;只有已批准且未过期的选项会进入处理方案中心和插件。草稿只复制,不会外发。"
      />

      <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-3 shadow-subtle">
        <div className="grid gap-1 text-xs text-muted-foreground">
          <label htmlFor="approvals-status">状态</label>
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v as StatusFilter);
              resetView();
            }}
          >
            <SelectTrigger
              id="approvals-status"
              className="w-36"
              data-ocid="approvals.status.select"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1 text-xs text-muted-foreground">
          <label htmlFor="approvals-group">群</label>
          <Select
            value={group}
            onValueChange={(v) => {
              setGroup(v);
              resetView();
            }}
          >
            <SelectTrigger
              id="approvals-group"
              className="w-60"
              data-ocid="approvals.group.select"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_GROUPS}>全部群</SelectItem>
              {[...groupNames].map(([ref, name]) => (
                <SelectItem key={ref} value={ref}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <label
            htmlFor="approvals-select-all"
            className="flex items-center gap-2 text-sm"
          >
            <Checkbox
              id="approvals-select-all"
              checked={allSelected}
              disabled={selectable.length === 0}
              onCheckedChange={(c) => toggleAll(c === true)}
              data-ocid="approvals.select_all.checkbox"
            />
            全选本页可批准项({formatCount(selectable.length)})
          </label>
          <Button
            type="button"
            size="sm"
            disabled={selectedIds.length === 0 || batch.isPending}
            onClick={approveSelected}
            title={
              selectedIds.length === 0 ? "请先勾选要批准的选项" : undefined
            }
            data-ocid="approvals.batch_approve.primary_button"
          >
            <CheckCheck className="size-4" aria-hidden="true" />
            {batch.isPending
              ? "批量批准中…"
              : `批量批准(${formatCount(selectedIds.length)})`}
          </Button>
        </div>
      </div>

      {batchResult && (
        <BatchResultNotice
          result={batchResult}
          onDismiss={() => setBatchResult(null)}
        />
      )}

      <Panel
        title="回复选项"
        actions={
          page.data && (
            <span className="text-xs text-muted-foreground">
              共 {formatCount(page.data.total)} 条
            </span>
          )
        }
      >
        <QueryBoundary
          query={page}
          rows={4}
          isEmpty={(p) => p.items.length === 0}
          emptyTitle="没有符合条件的回复选项"
          emptyDescription="上传聊天记录后,系统会自动生成回复选项;也可以调整上方的状态或群筛选。"
          emptyAction={
            <Button asChild size="sm" variant="outline">
              <Link to="/upload" data-ocid="approvals.upload_link">
                去上传聊天记录
              </Link>
            </Button>
          }
        >
          {(p) => (
            <>
              <div data-ocid="approvals.list" className="space-y-3 p-4">
                {p.items.map((option, i) => (
                  <ReplyOptionCard
                    key={option.id.toString()}
                    option={option}
                    index={i + 1}
                    groupLabel={
                      groupNames.get(option.groupRef) ?? option.groupRef
                    }
                    selected={selected.has(option.id.toString())}
                    onSelectedChange={(c) => toggle(option.id, c)}
                  />
                ))}
              </div>
              <Pager
                ocid="approvals"
                offset={offset}
                limit={DEFAULT_PAGE_SIZE}
                total={Number(p.total)}
                onChange={(o) => {
                  setOffset(o);
                  setSelected(new Set());
                }}
              />
            </>
          )}
        </QueryBoundary>
      </Panel>
    </div>
  );
}
