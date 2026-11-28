import type { Snapshot } from "@/backend";
import { Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { Pager } from "@/components/eval/Pager";
import { ShadowPausePanel } from "@/components/eval/ShadowPausePanel";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCurrentRole } from "@/hooks/useAccess";
import {
  useCreateSnapshot,
  useRollbackToSnapshot,
  useSnapshots,
} from "@/hooks/useWorkflow";
import {
  errorText,
  formatCount,
  formatDateTime,
  shortPrincipal,
} from "@/lib/format";
import { Camera, Undo2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";

const PAGE_SIZE = 20;

export function SnapshotsTab() {
  const { isAdmin } = useCurrentRole();
  const [offset, setOffset] = useState(0);
  const query = useSnapshots({ offset, limit: PAGE_SIZE });
  const create = useCreateSnapshot();
  const rollback = useRollbackToSnapshot();
  const [note, setNote] = useState("");
  const [target, setTarget] = useState<Snapshot | null>(null);

  const onCreate = (e: FormEvent) => {
    e.preventDefault();
    const captured = note.trim();
    if (!captured) return;
    setNote("");
    create.mutate(captured, {
      onSuccess: (id) => toast.success(`快照 #${id.toString()} 已创建`),
      onError: () => setNote((cur) => (cur === "" ? captured : cur)),
    });
  };

  const onConfirmRollback = () => {
    if (!target) return;
    const snap = target;
    rollback.mutate(snap.id, {
      onSuccess: () => {
        toast.success(`已回滚到快照 #${snap.id.toString()}`);
        setTarget(null);
      },
    });
  };

  return (
    <div className="space-y-4">
      <ShadowPausePanel />

      {isAdmin && (
        <Panel title="创建快照">
          <form
            onSubmit={onCreate}
            data-ocid="eval.snapshot.form"
            className="flex flex-wrap items-end gap-3 p-4"
          >
            <div className="min-w-60 flex-1 space-y-1.5">
              <Label htmlFor="snapshot-note">备注</Label>
              <Input
                id="snapshot-note"
                data-ocid="eval.snapshot.input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="例如:第一周审核后的稳定版本"
              />
            </div>
            <Button
              type="submit"
              size="sm"
              data-ocid="eval.snapshot.submit_button"
              disabled={note.trim().length === 0 || create.isPending}
            >
              <Camera className="size-4" aria-hidden="true" />
              {create.isPending ? "创建中…" : "创建快照"}
            </Button>
            {create.isError && (
              <p
                role="alert"
                data-ocid="eval.snapshot.error_state"
                className="w-full text-xs text-destructive"
              >
                {errorText(create.error)}
              </p>
            )}
          </form>
        </Panel>
      )}

      <Panel title="快照列表">
        <QueryBoundary
          query={query}
          isEmpty={(d) => d.total === 0n}
          emptyTitle="还没有快照"
          emptyDescription={
            isAdmin
              ? "在重要审核节点创建快照,之后可一键回滚到该版本。"
              : "管理员创建快照后会显示在这里。"
          }
        >
          {(data) => (
            <>
              <div className="overflow-auto" data-ocid="eval.snapshot.table">
                <Table>
                  <TableHeader className="sticky top-0 bg-card">
                    <TableRow>
                      <TableHead className="w-14 text-right">编号</TableHead>
                      <TableHead className="w-36">创建时间</TableHead>
                      <TableHead>创建人</TableHead>
                      <TableHead>备注</TableHead>
                      <TableHead className="text-right">规则数</TableHead>
                      <TableHead className="text-right">模板数</TableHead>
                      {isAdmin && <TableHead className="w-24" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.items.map((s, idx) => (
                      <TableRow
                        key={s.id.toString()}
                        data-ocid={`eval.snapshot.row.${idx + 1}`}
                      >
                        <TableCell className="text-right tabular-nums">
                          {s.id.toString()}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {formatDateTime(s.createdAt)}
                        </TableCell>
                        <TableCell
                          className="font-mono text-xs"
                          title={s.createdBy.toText()}
                        >
                          {shortPrincipal(s.createdBy.toText())}
                        </TableCell>
                        <TableCell className="max-w-sm whitespace-normal break-words">
                          {s.note}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCount(s.rules.length)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCount(s.templates.length)}
                        </TableCell>
                        {isAdmin && (
                          <TableCell>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              data-ocid={`eval.snapshot.rollback_button.${idx + 1}`}
                              onClick={() => {
                                rollback.reset();
                                setTarget(s);
                              }}
                            >
                              <Undo2 className="size-4" aria-hidden="true" />
                              回滚
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Pager
                ocid="eval.snapshot"
                offset={offset}
                limit={PAGE_SIZE}
                total={Number(data.total)}
                onChange={setOffset}
              />
            </>
          )}
        </QueryBoundary>
      </Panel>

      <AlertDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open && !rollback.isPending) setTarget(null);
        }}
      >
        <AlertDialogContent data-ocid="eval.rollback.dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>
              回滚到快照 #{target?.id.toString()}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              回滚后,规则与模板将恢复为该快照的版本({target?.rules.length ?? 0}{" "}
              条规则、{target?.templates.length ?? 0}{" "}
              个模板),检索将从此以该版本为准。此操作会记入变更历史;之后新增的修改不会保留。
            </AlertDialogDescription>
          </AlertDialogHeader>
          {rollback.isError && (
            <p
              role="alert"
              data-ocid="eval.rollback.error_state"
              className="text-sm text-destructive"
            >
              {errorText(rollback.error)}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel
              data-ocid="eval.rollback.cancel_button"
              disabled={rollback.isPending}
            >
              取消
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              data-ocid="eval.rollback.confirm_button"
              disabled={rollback.isPending}
              onClick={onConfirmRollback}
            >
              {rollback.isPending ? "回滚中…" : "确认回滚"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
