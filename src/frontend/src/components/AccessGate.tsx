import ApprovalWaiting from "@/components/ApprovalWaiting";
import { AuthFrame } from "@/components/SignInScreen";
import { ErrorState } from "@/components/StateViews";
import { Button } from "@/components/ui/button";
import { useCurrentRole } from "@/hooks/useAccess";
import { useSignOut } from "@/hooks/useSignOut";
import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

/** Lets only approved users (管理员 / 审核员) through to the workbench. */
export default function AccessGate({ children }: { children: ReactNode }) {
  const current = useCurrentRole();
  const signOut = useSignOut();

  if (current.isLoading) {
    return (
      <AuthFrame title="正在验证访问权限" description="请稍候…">
        <output
          data-ocid="access.loading_state"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          正在读取你的角色与审批状态
        </output>
      </AuthFrame>
    );
  }

  if (current.isError) {
    return (
      <AuthFrame title="无法验证访问权限" description="与后端通信失败。">
        <ErrorState
          error={current.error}
          onRetry={current.refetch}
          className="py-4"
        />
        <Button
          type="button"
          variant="outline"
          className="mt-2 w-full"
          data-ocid="access.signout_button"
          onClick={signOut}
        >
          退出登录
        </Button>
      </AuthFrame>
    );
  }

  if (!current.isApproved) return <ApprovalWaiting />;

  return <>{children}</>;
}
