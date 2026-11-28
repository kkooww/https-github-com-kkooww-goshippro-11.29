import { PageHeader, Panel } from "@/components/PageHeader";
import { ExportTable } from "@/components/export/ExportTable";
import { PackagePanel } from "@/components/export/PackagePanel";
import { RawExportPanel } from "@/components/export/RawExportPanel";
import { useExportDatasets } from "@/components/export/datasets";
import { useExportRunner } from "@/components/export/useExportRunner";
import { navItemForPath } from "@/lib/labels";

export default function ExportPage() {
  const nav = navItemForPath("/export");
  const { standard, restricted } = useExportDatasets();
  const { active, run } = useExportRunner();

  return (
    <div data-ocid="export.page" className="space-y-4">
      <PageHeader title={nav.label} description={nav.description} />
      <PackagePanel datasets={standard} />
      <Panel title="按表导出(已脱敏)">
        <ExportTable datasets={standard} active={active} onExport={run} />
      </Panel>
      <RawExportPanel datasets={restricted} active={active} onExport={run} />
    </div>
  );
}
