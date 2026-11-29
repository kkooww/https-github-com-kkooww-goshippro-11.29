import type { ApprovalStatus, UserRole } from "@/backend";
import { guardBackend, isBackendUnavailableError } from "@/lib/backendError";
import type { AppRole } from "@/lib/types";
import type { Principal } from "@icp-sdk/core/principal";
import { QK, useBackendMutation, useBackendQuery } from "./useBackend";

export function useIsCallerAdmin() {
  return useBackendQuery<boolean>([...QK.auth, "admin"], (a) =>
    guardBackend(() => a.isCallerAdmin()),
  );
}

export function useIsCallerApproved(pollWhileUnapproved = false) {
  return useBackendQuery<boolean>(
    [...QK.auth, "approved"],
    (a) => guardBackend(() => a.isCallerApproved()),
    { refetchInterval: pollWhileUnapproved ? 10_000 : false },
  );
}

export function useCallerUserRole() {
  return useBackendQuery<UserRole>([...QK.auth, "role"], (a) =>
    guardBackend(() => a.getCallerUserRole()),
  );
}

export interface CurrentRole {
  role: AppRole | null;
  isAdmin: boolean;
  isApproved: boolean;
  isLoading: boolean;
  isError: boolean;
  /** True when the role check failed because the backend is frozen, out of cycles or unreachable. */
  isBackendUnavailable: boolean;
  error: Error | null;
  refetch: () => void;
}

/** Role used by the shell: 管理员 (backend admin), 审核员 (approved user), or null (waiting for approval). */
export function useCurrentRole(pollWhileUnapproved = false): CurrentRole {
  const admin = useIsCallerAdmin();
  const approved = useIsCallerApproved(pollWhileUnapproved);
  const isAdmin = admin.data === true;
  const isApproved = isAdmin || approved.data === true;
  let role: AppRole | null = null;
  if (isAdmin) role = "admin";
  else if (isApproved) role = "reviewer";
  const error = admin.error ?? approved.error;
  return {
    role,
    isAdmin,
    isApproved,
    isLoading: admin.isLoading || approved.isLoading,
    isError: admin.isError || approved.isError,
    isBackendUnavailable: isBackendUnavailableError(error),
    error,
    refetch: () => {
      void admin.refetch();
      void approved.refetch();
    },
  };
}

export function useRequestApproval() {
  return useBackendMutation<void, void>(
    (a) => a.requestApproval(),
    [QK.auth, QK.access],
  );
}

export function useListApprovals(enabled = true) {
  return useBackendQuery(
    [...QK.access, "approvals"],
    (a) => a.listApprovals(),
    {
      enabled,
    },
  );
}

export function useSetApproval() {
  return useBackendMutation<{ user: Principal; status: ApprovalStatus }, void>(
    (a, v) => a.setApproval(v.user, v.status),
    [QK.access],
  );
}

export function useRemoveApproval() {
  return useBackendMutation<Principal, void>(
    (a, user) => a.removeApproval(user),
    [QK.access],
  );
}

export function useAssignUserRole() {
  return useBackendMutation<{ user: Principal; role: UserRole }, void>(
    (a, v) => a.assignCallerUserRole(v.user, v.role),
    [QK.access, QK.auth],
  );
}

export function useListInvites(enabled = true) {
  return useBackendQuery([...QK.access, "invites"], (a) => a.listInvites(), {
    enabled,
  });
}

export function useCreateInvite() {
  return useBackendMutation<
    { name: string; maxUses: bigint | null; expiresAt: bigint | null },
    string
  >((a, v) => a.createInvite(v.name, v.maxUses, v.expiresAt), [QK.access]);
}

export function useRevokeInvite() {
  return useBackendMutation<string, void>(
    (a, code) => a.revokeInvite(code),
    [QK.access],
  );
}
