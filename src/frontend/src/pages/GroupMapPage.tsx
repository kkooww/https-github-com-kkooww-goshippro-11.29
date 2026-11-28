import type { GroupMapping } from "@/backend";
import { PageHeader, Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { ImportPanel } from "@/components/groups/ImportPanel";
import { MappingForm } from "@/components/groups/MappingForm";
import { MappingTable } from "@/components/groups/MappingTable";
import { collectCustomers } from "@/components/groups/groupMapHelpers";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { usePlanCenter } from "@/hooks/usePlanCenter";
import { useGroupMappings } from "@/hooks/usePluginData";
import { navItemForPath } from "@/lib/labels";
import { isCommonScope } from "@/lib/planCenter";
import { Info } from "lucide-react";
import { useMemo, useState } from "react";

export default function GroupMapPage() {
  const nav = navItemForPath("/groups");
  const groups = useGroupMappings();
  const plans = usePlanCenter();
  const [editing, setEditing] = useState<GroupMapping | null>(null);

  const mappings = groups.data;
  const scenarios = plans.scenarios;
  const customers = useMemo(
    () =>
      collectCustomers(
        (scenarios ?? []).map((s) => s.scope).filter((s) => !isCommonScope(s)),
        mappings ?? [],
      ),
    [scenarios, mappings],
  );

  return (
    <div data-ocid="groupmap.page" className="space-y-4">
      <PageHeader title={nav.label} description={nav.description} />

      <Alert data-ocid="groupmap.info_panel">
        <Info className="size-4" aria-hidden="true" />
        <AlertTitle>没有对应关系的群,插件不会给出建议</AlertTitle>
        <AlertDescription>
          知识包只包含这里登记过的群。群名对不上客户的群不会进入知识包,Chrome
          插件在这些群里不显示任何建议。一个群名只能对应一个客户。
        </AlertDescription>
      </Alert>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <Panel title={mappings ? `对应关系(${mappings.length})` : "对应关系"}>
          <QueryBoundary
            query={groups}
            isEmpty={(d) => d.length === 0}
            emptyTitle="还没有群名对应关系"
            emptyDescription="在右侧添加第一条,或批量粘贴导入。登记后重新导出知识包,插件才会为该群显示建议。"
          >
            {(data) => (
              <MappingTable
                mappings={data}
                customers={customers}
                editing={editing}
                onEdit={setEditing}
              />
            )}
          </QueryBoundary>
        </Panel>

        <div className="space-y-4">
          <Panel title="添加对应关系" bodyClassName="p-4">
            <MappingForm
              mappings={mappings ?? []}
              customers={customers}
              onEditExisting={setEditing}
            />
          </Panel>
          <Panel title="批量导入" bodyClassName="p-4">
            <ImportPanel mappings={mappings ?? []} />
          </Panel>
        </div>
      </div>
    </div>
  );
}
