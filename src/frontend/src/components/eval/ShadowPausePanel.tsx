import { ToneBadge } from "@/components/Badges";
import { Panel } from "@/components/PageHeader";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useCurrentRole } from "@/hooks/useAccess";
import { useSetShadowPaused, useShadowPaused } from "@/hooks/useWorkflow";
import { errorText } from "@/lib/format";
import { toast } from "sonner";

export function ShadowPausePanel() {
  const { isAdmin } = useCurrentRole();
  const paused = useShadowPaused();
  const setPaused = useSetShadowPaused();
  const isPaused = paused.data === true;

  return (
    <Panel title="影子回复开关">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0 space-y-0.5">
          <Label htmlFor="shadow-pause-switch" className="text-sm font-medium">
            暂停影子回复
          </Label>
          <p className="text-sm text-muted-foreground">
            暂停后不再生成新的影子回复草稿;已有记录保留。草稿始终只记录,不会外发给客户。
          </p>
          {!isAdmin && (
            <p className="text-xs text-muted-foreground">仅管理员可切换。</p>
          )}
          {setPaused.isError && (
            <p
              role="alert"
              data-ocid="eval.shadow_pause.error_state"
              className="text-xs text-destructive"
            >
              {errorText(setPaused.error)}
            </p>
          )}
          {paused.isError && (
            <p
              role="alert"
              data-ocid="eval.shadow_status.error_state"
              className="text-xs text-destructive"
            >
              {errorText(paused.error)}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <ToneBadge tone={isPaused ? "mid" : "approved"}>
            {paused.isLoading ? "读取中" : isPaused ? "已暂停" : "运行中"}
          </ToneBadge>
          <Switch
            id="shadow-pause-switch"
            data-ocid="eval.shadow_pause.switch"
            checked={isPaused}
            disabled={!isAdmin || paused.isLoading || setPaused.isPending}
            onCheckedChange={(next) =>
              setPaused.mutate(next, {
                onSuccess: () =>
                  toast.success(next ? "影子回复已暂停" : "影子回复已恢复"),
              })
            }
          />
        </div>
      </div>
    </Panel>
  );
}
