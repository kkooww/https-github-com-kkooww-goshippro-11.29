import { PageHeader } from "@/components/PageHeader";
import { HistoryTab } from "@/components/eval/HistoryTab";
import { ScoringTab } from "@/components/eval/ScoringTab";
import { SnapshotsTab } from "@/components/eval/SnapshotsTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { navItemForPath } from "@/lib/labels";

export default function EvalPage() {
  const nav = navItemForPath("/eval");
  return (
    <div data-ocid="eval.page" className="space-y-4">
      <PageHeader title={nav.label} description={nav.description} />
      <Tabs defaultValue="scoring" className="space-y-4">
        <TabsList data-ocid="eval.tabs">
          <TabsTrigger value="scoring" data-ocid="eval.scoring.tab">
            评分
          </TabsTrigger>
          <TabsTrigger value="history" data-ocid="eval.history.tab">
            变更历史
          </TabsTrigger>
          <TabsTrigger value="snapshots" data-ocid="eval.snapshots.tab">
            快照与回滚
          </TabsTrigger>
        </TabsList>
        <TabsContent value="scoring">
          <ScoringTab />
        </TabsContent>
        <TabsContent value="history">
          <HistoryTab />
        </TabsContent>
        <TabsContent value="snapshots">
          <SnapshotsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
