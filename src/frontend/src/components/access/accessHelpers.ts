import { ApprovalStatus, type InviteInfo, InviteStatus } from "@/backend";
import type { ToneBadgeTone } from "@/components/access/types";

export const APPROVAL_TONE: Record<ApprovalStatus, ToneBadgeTone> = {
  [ApprovalStatus.pending]: "pending",
  [ApprovalStatus.approved]: "approved",
  [ApprovalStatus.rejected]: "high",
};

export const INVITE_TONE: Record<InviteStatus, ToneBadgeTone> = {
  [InviteStatus.valid]: "approved",
  [InviteStatus.expired]: "expired",
  [InviteStatus.revoked]: "expired",
  [InviteStatus.usedUp]: "mid",
  [InviteStatus.invalid]: "high",
};

/** Derive the display status of an invite from the data the backend lists. */
export function inviteStatusOf(
  invite: InviteInfo,
  nowNs: bigint,
): InviteStatus {
  if (invite.revoked) return InviteStatus.revoked;
  if (invite.expiresAt !== undefined && invite.expiresAt <= nowNs) {
    return InviteStatus.expired;
  }
  if (
    invite.maxUses !== undefined &&
    BigInt(invite.redemptions.length) >= invite.maxUses
  ) {
    return InviteStatus.usedUp;
  }
  return InviteStatus.valid;
}

/** Shareable link `https://<app origin>/?invite=<code>`. */
export function buildInviteLink(code: string): string {
  return `${window.location.origin}/?invite=${encodeURIComponent(code)}`;
}
