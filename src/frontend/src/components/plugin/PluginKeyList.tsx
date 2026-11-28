import type { PluginAccessKeyView } from "@/backend";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePluginKeys, useRevokePluginKey } from "@/hooks/usePluginData";
import { formatDateTime } from "@/lib/format";
import { KeyRound, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/** Personal access keys of the plugin: list with status and a confirmed revoke action. */
export function PluginKeyList() {
  const keys = usePluginKeys();
  const revoke = useRevokePluginKey();
  const [target, setTarget] = useState<PluginAccessKeyView | null>(null);

  const confirmRevoke = () => {
    if (!target) return;
    const key = target;
    setTarget(null);
    revoke.mutate(key.id, {
      onSuccess: () =>
        toast.success(`已撤销密钥「${key.name}」,使用它的插件将无法再同步`),
    });
  };

  if (keys.isError) {
    return (
      <ErrorState
        error={keys.error}
        onRetry={() => void keys.refetch()}
        className="py-6"
      />
    );
  }
  if (keys.isLoading || keys.data === undefined) {
    return <LoadingState rows={2} className="p-0" />;
  }
  const list = [...keys.data].sort((a, b) =>
    a.revoked === b.revoked
      ? Number(b.createdAt - a.createdAt)
      : a.revoked
        ? 1
        : -1,
  );
  if (list.length === 0) {
    return (
      <EmptyState
        icon={<KeyRound className="size-5" aria-hidden="true" />}
        title="还没有访问密钥"
        description="新建一个访问密钥,粘贴到插件设置页后,插件就能自动同步知识包。"
        className="rounded-md border border-dashed py-6"
      />
    );
  }

  return (
    <>
      <ul data-ocid="plugin.keys.list" className="divide-y rounded-md border">
        {list.map((k, i) => (
          <li
            key={k.id.toString()}
            data-ocid={`plugin.keys.item.${i + 1}`}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{k.name || "未命名密钥"}</p>
              <p className="text-xs text-muted-foreground">
                <span className="font-mono">…{k.hint}</span> · 创建于{" "}
                {formatDateTime(k.createdAt)}
              </p>
            </div>
            {k.revoked ? (
              <Badge variant="secondary">已撤销</Badge>
            ) : (
              <>
                <Badge className="border-transparent bg-success/15 text-success hover:bg-success/15">
                  有效
                </Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  disabled={revoke.isPending && revoke.variables === k.id}
                  data-ocid={`plugin.keys.delete_button.${i + 1}`}
                  onClick={() => setTarget(k)}
                >
                  {revoke.isPending && revoke.variables === k.id && (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  撤销
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
      <AlertDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
      >
        <AlertDialogContent data-ocid="plugin.keys.dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>撤销访问密钥?</AlertDialogTitle>
            <AlertDialogDescription>
              撤销「{target?.name}
              」后,填了这个密钥的插件会提示「访问密钥错误或已撤销」并停止同步,已下载的知识包仍可继续使用。撤销后无法恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-ocid="plugin.keys.cancel_button">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-ocid="plugin.keys.confirm_button"
              onClick={confirmRevoke}
            >
              撤销密钥
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
