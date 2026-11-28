import type { PlansSearch } from "@/App";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import { PlanFilters } from "@/components/plans/PlanFilters";
import { PlanSummaryStrip } from "@/components/plans/PlanSummaryStrip";
import { ScenarioCard } from "@/components/plans/ScenarioCard";
import { Button } from "@/components/ui/button";
import { usePlanCenter } from "@/hooks/usePlanCenter";
import { navItemForPath } from "@/lib/labels";
import {
  type Scenario,
  approvedOptions,
  filterScenarios,
  summarize,
  uniqueValues,
} from "@/lib/planCenter";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { SearchX, Upload } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

export default function PlanCenterPage() {
  const nav = navItemForPath("/plans");
  const search: PlansSearch = useSearch({ from: "/plans" });
  const navigate = useNavigate();
  const plans = usePlanCenter();

  const urlQ = search.q ?? "";
  const [qDraft, setQDraft] = useState(urlQ);
  useEffect(() => {
    setQDraft(urlQ);
  }, [urlQ]);

  const [approvedOnly, setApprovedOnly] = useState(false);

  const scenarios = plans.scenarios;
  const summary = useMemo(
    () => (scenarios ? summarize(scenarios) : undefined),
    [scenarios],
  );
  const topics = useMemo(
    () => uniqueValues((scenarios ?? []).map((s) => s.topic)),
    [scenarios],
  );
  const scopes = useMemo(
    () => uniqueValues((scenarios ?? []).map((s) => s.scope)),
    [scenarios],
  );
  const visible = useMemo(() => {
    if (!scenarios) return [];
    const matched = filterScenarios(scenarios, {
      q: search.q,
      topic: search.topic,
      scope: search.scope,
    });
    if (!approvedOnly) return matched;
    return matched.reduce<Scenario[]>((acc, scenario) => {
      const usable = approvedOptions(scenario);
      if (usable.length > 0) acc.push({ ...scenario, options: usable });
      return acc;
    }, []);
  }, [scenarios, search.q, search.topic, search.scope, approvedOnly]);

  function update(patch: PlansSearch) {
    if (patch.q !== undefined) setQDraft(patch.q);
    void navigate({
      to: "/plans",
      search: (prev: PlansSearch): PlansSearch => ({
        q: ("q" in patch ? patch.q : prev.q) || undefined,
        topic: "topic" in patch ? patch.topic : prev.topic,
        scope: "scope" in patch ? patch.scope : prev.scope,
      }),
      replace: true,
    });
  }

  function clearFilters() {
    setQDraft("");
    setApprovedOnly(false);
    void navigate({ to: "/plans", search: {}, replace: true });
  }

  const filtersActive = !!(
    search.q ||
    search.topic ||
    search.scope ||
    approvedOnly
  );

  return (
    <div data-ocid="plans.page" className="space-y-4">
      <PageHeader title={nav.label} description={nav.description} />

      {plans.isLoading ? (
        <LoadingState rows={6} />
      ) : plans.isError ? (
        <ErrorState error={plans.error} onRetry={plans.refetch} />
      ) : !scenarios || scenarios.length === 0 ? (
        <div className="rounded-lg border bg-card shadow-subtle">
          <EmptyState
            title="还没有可整理的处理方案"
            description="处理方案来自已通过审核的案例,以及已通过或待审的规则与回复模板。请先上传 CSV 并生成案例。"
            action={
              <Button asChild size="sm" data-ocid="plans.upload_link">
                <Link to="/upload">
                  <Upload className="size-4" aria-hidden="true" />
                  前往上传页
                </Link>
              </Button>
            }
          />
        </div>
      ) : (
        <>
          {summary && <PlanSummaryStrip summary={summary} />}
          <p className="text-xs text-muted-foreground">
            仅展示已脱敏内容;只有已批准的方案会被插件使用。须转人工或依据不足的场景不提供回复草稿,草稿只能复制,页面不会向客户发送任何消息。
          </p>
          <PlanFilters
            q={qDraft}
            topic={search.topic}
            scope={search.scope}
            topics={topics}
            scopes={scopes}
            approvedOnly={approvedOnly}
            onApprovedOnlyChange={setApprovedOnly}
            onChange={update}
            onClear={clearFilters}
          />
          {visible.length === 0 ? (
            <div className="rounded-lg border bg-card shadow-subtle">
              <EmptyState
                icon={<SearchX className="size-5" aria-hidden="true" />}
                title="没有符合条件的场景"
                description="换个关键词,或清除筛选后再试。"
                action={
                  filtersActive ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={clearFilters}
                      data-ocid="plans.empty_clear_button"
                    >
                      清除筛选
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div data-ocid="plans.scenario.list" className="space-y-4">
              {visible.map((scenario, i) => (
                <ScenarioCard
                  key={scenario.key}
                  scenario={scenario}
                  index={i + 1}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
