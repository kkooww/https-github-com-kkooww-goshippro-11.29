import { Panel } from "@/components/PageHeader";
import { ErrorState, LoadingState } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import {
  useLastPackExport,
  usePluginPack,
  useRecordPackExport,
} from "@/hooks/usePluginData";
import { downloadBlob } from "@/lib/exporters";
import { diffAgainstLast, packOptionIds } from "@/lib/pluginPack";
import type { PluginPack } from "@/lib/pluginTypes";
import { AlertTriangle, Download, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { PackSummary } from "./PackSummary";

const NS_PER_MS = 1_000_000n;

function ExportButton({
  pack,
  disabled,
}: {
  pack: PluginPack | undefined;
  disabled: boolean;
}) {
  const record = useRecordPackExport();

  const run = () => {
    if (!pack) return;
    const optionIds = packOptionIds(pack);
    downloadBlob(
      new Blob([`${JSON.stringify(pack, null, 2)}\n`], {
        type: "application/json;charset=utf-8",
      }),
      `plugin_knowledge_pack_${pack.packVersion}.json`,
    );
    const generated = Date.parse(pack.generatedAt);
    record.mutate(
      {
        version: pack.packVersion,
        generatedAt:
          BigInt(Number.isNaN(generated) ? Date.now() : generated) * NS_PER_MS,
        approvedOptionIds: optionIds,
      },
      {
        onSuccess: () =>
          toast.success(
            `知识包 ${pack.packVersion} 已下载并记录(${optionIds.length} 个已批准选项)`,
          ),
      },
    );
  };

  return (
    <Button
      type="button"
      size="sm"
      className="gap-1.5"
      disabled={disabled || !pack || record.isPending}
      data-ocid="plugin.export_button"
      onClick={run}
    >
      {record.isPending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        <Download className="size-4" aria-hidden="true" />
      )}
      导出插件知识包
    </Button>
  );
}

export function PackExportPanel() {
  const packQuery = usePluginPack();
  const last = useLastPackExport();
  const { pack } = packQuery;

  const optionCount = pack ? packOptionIds(pack).length : 0;
  const changedCount =
    pack && last.data !== undefined
      ? diffAgainstLast(pack, last.data?.approvedOptionIds ?? [])
      : undefined;
  const isEmpty = pack !== undefined && optionCount === 0;

  return (
    <Panel
      title="手动导出知识包(备用)"
      actions={
        <ExportButton
          pack={pack}
          disabled={packQuery.isLoading || packQuery.isError}
        />
      }
      bodyClassName="space-y-3 p-4 text-sm"
    >
      {packQuery.isError ? (
        <ErrorState error={packQuery.error} onRetry={packQuery.refetch} />
      ) : packQuery.isLoading || !pack ? (
        <LoadingState rows={3} />
      ) : (
        <>
          {isEmpty && (
            <div
              role="alert"
              data-ocid="plugin.empty_state"
              className="flex gap-2 rounded-md border border-warning/60 bg-warning/20 px-3 py-2 text-warning-foreground"
            >
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <p>
                目前还没有已批准的回复选项,导出的知识包只含群名对应表和必须转人工清单,插件不会给出任何建议。
                可先到「处理方案中心」审核批准方案后再导出;现在也可以先导出现有部分。
              </p>
            </div>
          )}
          <PackSummary
            pack={pack}
            optionCount={optionCount}
            changedCount={changedCount}
          />
          <div className="flex gap-2 rounded-md border bg-muted px-3 py-2">
            <ShieldCheck
              className="mt-0.5 size-4 shrink-0 text-success"
              aria-hidden="true"
            />
            <p>
              知识包只包含已批准、已脱敏的方案,且只涵盖各群自己客户的方案;不含买家个人信息和其他客户的报价。
              只批准了一部分也可以随时导出,未批准的内容不会进入知识包。
            </p>
          </div>
          {pack.groups.length === 0 && (
            <p
              data-ocid="plugin.groups_warning"
              className="text-muted-foreground"
            >
              尚未维护群名与客户对应表:专属客户的方案不会进入知识包,群名对不上时插件不显示建议。
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
