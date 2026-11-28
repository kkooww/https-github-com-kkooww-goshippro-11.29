import { PageHeader } from "@/components/PageHeader";
import { AutoSyncPanel } from "@/components/plugin/AutoSyncPanel";
import { DailyUpdatePanel } from "@/components/plugin/DailyUpdatePanel";
import { ExtensionPanel } from "@/components/plugin/ExtensionPanel";
import { PackExportPanel } from "@/components/plugin/PackExportPanel";
import { navItemForPath } from "@/lib/labels";

export default function PluginPage() {
  const nav = navItemForPath("/plugin");
  return (
    <div data-ocid="plugin.page" className="space-y-4">
      <PageHeader title={nav.label} description={nav.description} />
      <AutoSyncPanel />
      <ExtensionPanel />
      <PackExportPanel />
      <DailyUpdatePanel />
    </div>
  );
}
