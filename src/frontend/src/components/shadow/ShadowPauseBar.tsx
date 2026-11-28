import { Switch } from "@/components/ui/switch";
import { useCurrentRole } from "@/hooks/useAccess";
import { useSetShadowPaused, useShadowPaused } from "@/hooks/useWorkflow";
import { errorText } from "@/lib/format";
import { PauseCircle, PlayCircle } from "lucide-react";
import { toast } from "sonner";

export function ShadowPauseBar() {
  const paused = useShadowPaused();
  const setPaused = useSetShadowPaused();
  const { isAdmin } = useCurrentRole();
  const isPaused = paused.data === true;

  function toggle(next: boolean) {
    setPaused.mutate(next, {
      onSuccess: () =>
        toast.success(next ? "影子回复已暂停" : "影子回复已恢复"),
      onError: (err) => toast.error(errorText(err)),
    });
  }

  return (
    <div
      data-ocid="shadow.pause.panel"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-2.5 shadow-subtle"
    >
      <div className="flex min-w-0 items-center gap-2">
        {isPaused ? (
          <PauseCircle className="size-5 text-warning" aria-hidden="true" />
        ) : (
          <PlayCircle className="size-5 text-success" aria-hidden="true" />
        )}
        <div className="min-w-0">
          <p className="text-sm font-medium">
            {paused.isLoading
              ? "正在读取状态…"
              : paused.isError
                ? "暂停状态读取失败"
                : isPaused
                  ? "影子回复已暂停"
                  : "影子回复运行中"}
          </p>
          <p className="text-xs text-muted-foreground">
            草稿仅供人工参考,系统只记录与复制,不会发送给客户。
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="shadow-pause-switch" className="text-sm">
          暂停
        </label>
        <Switch
          id="shadow-pause-switch"
          data-ocid="shadow.pause.switch"
          checked={isPaused}
          disabled={!isAdmin || paused.isLoading || setPaused.isPending}
          onCheckedChange={toggle}
        />
        {!isAdmin && (
          <span className="text-xs text-muted-foreground">仅管理员可切换</span>
        )}
      </div>
    </div>
  );
}
