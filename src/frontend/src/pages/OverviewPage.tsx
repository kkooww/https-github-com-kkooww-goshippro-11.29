import { PageHeader } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { DeliverablesPanel } from "@/components/overview/DeliverablesPanel";
import { ExportReadinessPanel } from "@/components/overview/ExportReadinessPanel";
import {
  GettingStartedGuide,
  ManualUpdateBanner,
} from "@/components/overview/GettingStartedGuide";
import { MissingItemsPanel } from "@/components/overview/MissingItemsPanel";
import { PendingPanel } from "@/components/overview/PendingPanel";
import { PipelineProgress } from "@/components/overview/PipelineProgress";
import { QuickLinks } from "@/components/overview/QuickLinks";
import { StepsPanel } from "@/components/overview/StepsPanel";
import { UnmatchedGroupsPanel } from "@/components/overview/UnmatchedGroupsPanel";
import { WeeklyReviewPanel } from "@/components/overview/WeeklyReviewPanel";
import { useCurrentRole } from "@/hooks/useAccess";
import { useOverview } from "@/hooks/useWorkflow";
import { navItemForPath } from "@/lib/labels";

export default function OverviewPage() {
  const nav = navItemForPath("/");
  const overview = useOverview();
  const { isAdmin } = useCurrentRole();

  return (
    <div data-ocid="overview.page" className="space-y-4">
      <PageHeader title={nav.label} description={nav.description} />
      <ManualUpdateBanner />
      <GettingStartedGuide />
      <PipelineProgress />
      <QueryBoundary query={overview} rows={8}>
        {(data) => {
          const { pending } = data;
          const waitingTotal =
            pending.cases + pending.rules + pending.templates;
          return (
            <div className="space-y-4">
              <div className="grid gap-4 xl:grid-cols-2">
                <StepsPanel steps={data.steps} />
                <DeliverablesPanel items={data.deliverables} />
              </div>
              <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
                <PendingPanel pending={pending} />
                <WeeklyReviewPanel
                  weeks={data.weeklyReviews}
                  waitingTotal={waitingTotal + pending.exceptions}
                />
                <ExportReadinessPanel items={data.deliverables} />
              </div>
              <UnmatchedGroupsPanel />
              <MissingItemsPanel items={data.missingItems} />
              <QuickLinks isAdmin={isAdmin} />
            </div>
          );
        }}
      </QueryBoundary>
    </div>
  );
}
