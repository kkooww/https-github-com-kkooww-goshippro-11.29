import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/StateViews";
import { CoveragePanel } from "@/components/upload/CoveragePanel";
import { DataDictionaryPanel } from "@/components/upload/DataDictionaryPanel";
import { StandardReportPanel } from "@/components/upload/StandardReportPanel";
import {
  UploadSessionsPanel,
  UploadedTabsPanel,
} from "@/components/upload/UploadHistory";
import { UploadPanel } from "@/components/upload/UploadPanel";
import { useCurrentRole } from "@/hooks/useAccess";
import { navItemForPath } from "@/lib/labels";
import { ShieldAlert } from "lucide-react";

export default function UploadPage() {
  const nav = navItemForPath("/upload");
  const { isAdmin, isLoading } = useCurrentRole();

  return (
    <div data-ocid="upload.page" className="space-y-4">
      <PageHeader title={nav.label} description={nav.description} />
      {isLoading ? null : isAdmin ? (
        <UploadPanel />
      ) : (
        <div className="rounded-lg border bg-card shadow-subtle">
          <EmptyState
            icon={<ShieldAlert className="size-5" aria-hidden="true" />}
            title="仅管理员可以上传 CSV"
            description="下方的数据字典和覆盖报告对所有已批准成员可见。如需上传,请联系管理员。"
          />
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <UploadedTabsPanel />
        <UploadSessionsPanel />
      </div>
      <StandardReportPanel />
      <DataDictionaryPanel />
      <CoveragePanel />
    </div>
  );
}
