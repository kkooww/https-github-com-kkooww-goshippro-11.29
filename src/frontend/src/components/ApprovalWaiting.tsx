import { AuthFrame } from "@/components/SignInScreen";
import { ErrorState } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { useIsCallerApproved, useRequestApproval } from "@/hooks/useAccess";
import { useSignOut } from "@/hooks/useSignOut";
import { errorText } from "@/lib/format";
import { CheckCircle2, Loader2, LogOut, RefreshCw } from "lucide-react";
import { useState } from "react";

/** Shown to signed-in users who are not yet approved. Polls approval status every 10 s. */
export default function ApprovalWaiting() {
  const approved = useIsCallerApproved(true);
  const request = useRequestApproval();
  const signOut = useSignOut();
  const [requested, setRequested] = useState(false);

  const submit = () => {
    request.mutate(undefined, {
      onSuccess: () => setRequested(true),
    });
  };

  return (
    <AuthFrame
      title="等待管理员批准"
      description="你已登录,但账号尚未获准进入工作台。提交申请后,管理员批准即可使用,本页会自动刷新状态。"
    >
      <div className="space-y-3">
        {requested ? (
          <div
            data-ocid="approval.success_state"
            className="flex items-start gap-2 rounded-md border bg-muted/60 p-3 text-sm"
          >
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0 text-success"
              aria-hidden="true"
            />
            <span>申请已提交,等待管理员审批。批准后页面会自动进入工作台。</span>
          </div>
        ) : (
          <Button
            type="button"
            className="w-full"
            data-ocid="approval.request_button"
            disabled={request.isPending}
            onClick={submit}
          >
            {request.isPending && (
              <Loader2 className="animate-spin" aria-hidden="true" />
            )}
            申请访问权限
          </Button>
        )}
        {request.isError && (
          <p
            role="alert"
            data-ocid="approval.error_state"
            className="text-sm text-destructive"
          >
            {errorText(request.error)}
          </p>
        )}
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            data-ocid="approval.refresh_button"
            disabled={approved.isFetching}
            onClick={() => {
              void approved.refetch();
            }}
          >
            <RefreshCw
              className={approved.isFetching ? "animate-spin" : undefined}
              aria-hidden="true"
            />
            刷新状态
          </Button>
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            data-ocid="approval.signout_button"
            onClick={signOut}
          >
            <LogOut aria-hidden="true" />
            退出登录
          </Button>
        </div>
        {approved.isError && (
          <ErrorState error={approved.error} className="py-4" />
        )}
      </div>
    </AuthFrame>
  );
}
