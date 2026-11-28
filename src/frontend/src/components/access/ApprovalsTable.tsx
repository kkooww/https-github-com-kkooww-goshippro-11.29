import { ApprovalStatus, UserRole } from "@/backend";
import type { UserApprovalInfo } from "@/backend";
import { ToneBadge } from "@/components/Badges";
import { QueryBoundary } from "@/components/StateViews";
import { APPROVAL_TONE } from "@/components/access/accessHelpers";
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
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useAssignUserRole,
  useListApprovals,
  useRemoveApproval,
  useSetApproval,
} from "@/hooks/useAccess";
import { errorText, shortPrincipal } from "@/lib/format";
import { APPROVAL_STATUS_LABEL, USER_ROLE_LABEL } from "@/lib/labels";
import type { Principal } from "@icp-sdk/core/principal";
import { useState } from "react";
import { toast } from "sonner";

const ASSIGNABLE_ROLES: UserRole[] = [UserRole.admin, UserRole.user];
const STATUS_ORDER: Record<ApprovalStatus, number> = {
  [ApprovalStatus.pending]: 0,
  [ApprovalStatus.approved]: 1,
  [ApprovalStatus.rejected]: 2,
};

interface PendingRole {
  user: Principal;
  role: UserRole;
}

export default function ApprovalsTable({
  selfPrincipal,
}: {
  selfPrincipal: string | null;
}) {
  const approvals = useListApprovals();
  const setApproval = useSetApproval();
  const removeApproval = useRemoveApproval();
  const assignRole = useAssignUserRole();
  const [removing, setRemoving] = useState<Principal | null>(null);
  const [pendingRole, setPendingRole] = useState<PendingRole | null>(null);

  const busy =
    setApproval.isPending || removeApproval.isPending || assignRole.isPending;

  const decide = (user: Principal, status: ApprovalStatus) => {
    setApproval.mutate(
      { user, status },
      {
        onSuccess: () =>
          toast.success(
            status === ApprovalStatus.approved
              ? "已通过该用户"
              : "已拒绝该用户",
          ),
        onError: (e) => toast.error(errorText(e)),
      },
    );
  };

  const applyRole = (user: Principal, role: UserRole) => {
    assignRole.mutate(
      { user, role },
      {
        onSuccess: () => toast.success(`已设为${USER_ROLE_LABEL[role]}`),
        onError: (e) => toast.error(errorText(e)),
      },
    );
  };

  const confirmRemove = () => {
    if (!removing) return;
    removeApproval.mutate(removing, {
      onSuccess: () => toast.success("已移除该用户记录"),
      onError: (e) => toast.error(errorText(e)),
    });
    setRemoving(null);
  };

  const sorted = (rows: UserApprovalInfo[]) =>
    [...rows].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);

  return (
    <>
      <QueryBoundary
        query={approvals}
        isEmpty={(rows) => rows.length === 0}
        emptyTitle="暂无登录申请"
        emptyDescription="用户登录并申请访问后,会出现在这里等待审批。"
      >
        {(rows) => (
          <Table data-ocid="access.table">
            <TableHeader>
              <TableRow>
                <TableHead>用户</TableHead>
                <TableHead>审批状态</TableHead>
                <TableHead>设置角色</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted(rows).map((row, idx) => {
                const text = row.principal.toString();
                const isSelf = text === selfPrincipal;
                const pos = idx + 1;
                return (
                  <TableRow key={text} data-ocid={`access.row.${pos}`}>
                    <TableCell className="min-w-0">
                      <span className="font-mono text-xs" title={text}>
                        {shortPrincipal(text)}
                      </span>
                      {isSelf && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          (你)
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <ToneBadge tone={APPROVAL_TONE[row.status]}>
                        {APPROVAL_STATUS_LABEL[row.status]}
                      </ToneBadge>
                    </TableCell>
                    <TableCell>
                      <Select
                        value=""
                        disabled={busy || isSelf}
                        onValueChange={(value) =>
                          setPendingRole({
                            user: row.principal,
                            role: value as UserRole,
                          })
                        }
                      >
                        <SelectTrigger
                          size="sm"
                          className="w-32"
                          aria-label="设置角色"
                          data-ocid={`access.role_select.${pos}`}
                        >
                          <SelectValue placeholder="选择角色" />
                        </SelectTrigger>
                        <SelectContent>
                          {ASSIGNABLE_ROLES.map((r) => (
                            <SelectItem key={r} value={r}>
                              {USER_ROLE_LABEL[r]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap justify-end gap-2">
                        {row.status !== ApprovalStatus.approved && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={busy}
                            data-ocid={`access.approve_button.${pos}`}
                            onClick={() =>
                              decide(row.principal, ApprovalStatus.approved)
                            }
                          >
                            通过
                          </Button>
                        )}
                        {row.status !== ApprovalStatus.rejected && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy || isSelf}
                            data-ocid={`access.reject_button.${pos}`}
                            onClick={() =>
                              decide(row.principal, ApprovalStatus.rejected)
                            }
                          >
                            拒绝
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          disabled={busy || isSelf}
                          data-ocid={`access.delete_button.${pos}`}
                          onClick={() => setRemoving(row.principal)}
                        >
                          移除
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </QueryBoundary>

      <AlertDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
      >
        <AlertDialogContent data-ocid="access.remove_dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>移除该用户?</AlertDialogTitle>
            <AlertDialogDescription>
              将删除该用户的审批记录,其访问权限立即失效;之后该用户可以重新申请访问。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-ocid="access.cancel_button">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              data-ocid="access.confirm_button"
              onClick={confirmRemove}
            >
              确认移除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingRole !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRole(null);
        }}
      >
        <AlertDialogContent data-ocid="access.role_dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>
              设为{pendingRole ? USER_ROLE_LABEL[pendingRole.role] : ""}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingRole?.role === UserRole.admin
                ? "管理员可查看原始证据层并审批用户,请确认授权对象无误。"
                : "审核员可审核案例、规则与模板,但不能审批用户。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-ocid="access.role_cancel_button">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              data-ocid="access.role_confirm_button"
              onClick={() => {
                if (pendingRole) applyRole(pendingRole.user, pendingRole.role);
                setPendingRole(null);
              }}
            >
              确认
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
