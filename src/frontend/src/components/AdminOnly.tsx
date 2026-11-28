import { EmptyState } from "@/components/StateViews";
import { useCurrentRole } from "@/hooks/useAccess";
import { ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";

/** Route wrapper: renders children for administrators only. */
export default function AdminOnly({ children }: { children: ReactNode }) {
  const { isAdmin, isLoading } = useCurrentRole();
  if (isLoading) return null;
  if (!isAdmin) {
    return (
      <EmptyState
        icon={<ShieldAlert className="size-5" aria-hidden="true" />}
        title="仅管理员可访问"
        description="用户审批页面只对管理员开放。如需权限,请联系管理员。"
      />
    );
  }
  return <>{children}</>;
}
