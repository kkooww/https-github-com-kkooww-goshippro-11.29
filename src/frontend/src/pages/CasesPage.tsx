import type { Case } from "@/backend";
import { PageHeader, Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import {
  type CaseFilterState,
  CaseFilters,
  DEFAULT_FILTERS,
  applyFilters,
} from "@/components/cases/CaseFilters";
import { CaseForm } from "@/components/cases/CaseForm";
import { CaseTable } from "@/components/cases/CaseTable";
import { CaseTimeline } from "@/components/cases/CaseTimeline";
import { PilotProgress } from "@/components/cases/PilotProgress";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useCurrentRole } from "@/hooks/useAccess";
import { useCase, useCases } from "@/hooks/useKnowledge";
import { formatCount } from "@/lib/format";
import { navItemForPath } from "@/lib/labels";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";

const PAGE_SIZE = 200;

type FormTarget = { mode: "create" } | { mode: "edit"; item: Case };

function DetailSheet({
  id,
  fallback,
  onClose,
  onEdit,
  canReview,
}: {
  id: bigint;
  fallback: Case;
  onClose: () => void;
  onEdit: (c: Case) => void;
  canReview: boolean;
}) {
  const query = useCase(id);
  const item = query.data ?? fallback;
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        className="w-full overflow-y-auto sm:max-w-2xl"
        data-ocid="cases.detail.sheet"
      >
        <SheetHeader>
          <SheetTitle className="break-words pr-6">
            #{item.id.toString()} {item.topic}
          </SheetTitle>
          <SheetDescription>已脱敏的事件案例与时间线。</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          <CaseTimeline
            item={item}
            canReview={canReview}
            onEdit={() => onEdit(item)}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default function CasesPage() {
  const nav = navItemForPath("/cases");
  const { role } = useCurrentRole();
  const query = useCases({ offset: 0, limit: PAGE_SIZE });
  const [filters, setFilters] = useState<CaseFilterState>(DEFAULT_FILTERS);
  const [selected, setSelected] = useState<Case | null>(null);
  const [form, setForm] = useState<FormTarget | null>(null);

  const items = query.data?.items;
  const total = query.data ? Number(query.data.total) : 0;
  const customerCount = useMemo(
    () =>
      new Set((items ?? []).map((c) => c.customerKey).filter((k) => k)).size,
    [items],
  );
  const filtered = useMemo(
    () => (items ? applyFilters(items, filters) : []),
    [items, filters],
  );

  return (
    <div data-ocid="cases.page" className="space-y-4">
      <PageHeader
        title={nav.label}
        description={nav.description}
        actions={
          <Button
            type="button"
            size="sm"
            onClick={() => setForm({ mode: "create" })}
            data-ocid="cases.create_button"
          >
            <Plus className="size-4" aria-hidden="true" />
            新建案例
          </Button>
        }
      />
      <PilotProgress
        eventCount={items?.length ?? 0}
        customerCount={customerCount}
        total={total}
      />
      <Panel
        title="案例列表"
        actions={
          <span
            className="text-xs text-muted-foreground"
            data-ocid="cases.count"
          >
            显示 {formatCount(filtered.length)} / 共 {formatCount(total)}
          </span>
        }
      >
        <CaseFilters
          cases={items ?? []}
          filters={filters}
          onChange={setFilters}
        />
        <QueryBoundary
          query={query}
          isEmpty={(d) => d.items.length === 0}
          emptyTitle="还没有案例"
          emptyDescription="新建第一个案例,或等待上传解析后整理事件。"
          emptyAction={
            <Button
              type="button"
              size="sm"
              onClick={() => setForm({ mode: "create" })}
              data-ocid="cases.empty_create_button"
            >
              新建案例
            </Button>
          }
        >
          {() =>
            filtered.length === 0 ? (
              <div
                data-ocid="cases.filter_empty_state"
                className="px-4 py-10 text-center text-sm text-muted-foreground"
              >
                没有符合筛选条件的案例。
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                  data-ocid="cases.filter_empty_reset_button"
                >
                  清除筛选
                </Button>
              </div>
            ) : (
              <CaseTable
                cases={filtered}
                onOpen={setSelected}
                onEdit={(c) => setForm({ mode: "edit", item: c })}
              />
            )
          }
        </QueryBoundary>
        {total > PAGE_SIZE && (
          <p className="border-t px-3 py-2 text-xs text-muted-foreground">
            仅加载最近 {PAGE_SIZE} 条案例,筛选与进度统计基于已加载部分。
          </p>
        )}
      </Panel>

      {selected && (
        <DetailSheet
          id={selected.id}
          fallback={selected}
          canReview={role !== null}
          onClose={() => setSelected(null)}
          onEdit={(c) => {
            setSelected(null);
            setForm({ mode: "edit", item: c });
          }}
        />
      )}
      <Sheet
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
      >
        <SheetContent
          className="w-full overflow-y-auto sm:max-w-2xl"
          data-ocid="cases.form.sheet"
        >
          <SheetHeader>
            <SheetTitle>
              {form?.mode === "edit"
                ? `编辑案例 #${form.item.id.toString()}`
                : "新建案例"}
            </SheetTitle>
            <SheetDescription>
              案例保存后进入待审;带隐私标记的案例不会进入可检索层。
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-6">
            {form && (
              <CaseForm
                key={form.mode === "edit" ? form.item.id.toString() : "new"}
                existing={form.mode === "edit" ? form.item : null}
                onClose={() => setForm(null)}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
