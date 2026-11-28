import type { InviteInfo } from "@/backend";
import { InviteStatus } from "@/backend";
import { ToneBadge } from "@/components/Badges";
import { QueryBoundary } from "@/components/StateViews";
import CreateInviteForm from "@/components/access/CreateInviteForm";
import {
  INVITE_TONE,
  buildInviteLink,
  inviteStatusOf,
} from "@/components/access/accessHelpers";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useListInvites, useRevokeInvite } from "@/hooks/useAccess";
import {
  errorText,
  formatDateTime,
  nowTimestamp,
  shortPrincipal,
} from "@/lib/format";
import { INVITE_STATUS_LABEL } from "@/lib/labels";
import { Copy } from "lucide-react";
import { toast } from "sonner";

async function copyLink(code: string) {
  const link = buildInviteLink(code);
  try {
    await navigator.clipboard.writeText(link);
    toast.success("邀请链接已复制");
  } catch {
    toast.error("复制失败,请手动复制", { description: link });
  }
}

function InviteRow({
  invite,
  pos,
  now,
  busy,
  onRevoke,
}: {
  invite: InviteInfo;
  pos: number;
  now: bigint;
  busy: boolean;
  onRevoke: (code: string) => void;
}) {
  const status = inviteStatusOf(invite, now);
  const active = status === InviteStatus.valid;
  const used = invite.redemptions.length;
  return (
    <TableRow data-ocid={`access.invite_row.${pos}`}>
      <TableCell className="max-w-48 break-words font-medium">
        {invite.name}
      </TableCell>
      <TableCell>
        <ToneBadge tone={INVITE_TONE[status]}>
          {INVITE_STATUS_LABEL[status]}
        </ToneBadge>
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {used} /{" "}
        {invite.maxUses !== undefined ? String(invite.maxUses) : "不限"}
      </TableCell>
      <TableCell className="whitespace-nowrap">
        {invite.expiresAt !== undefined
          ? formatDateTime(invite.expiresAt)
          : "永不过期"}
      </TableCell>
      <TableCell className="max-w-56">
        {used === 0 ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <span
            className="font-mono text-xs"
            title={invite.redemptions
              .map((r) => `${r.user.toString()} ${formatDateTime(r.at)}`)
              .join("\n")}
          >
            {invite.redemptions
              .map((r) => shortPrincipal(r.user.toString()))
              .join("、")}
          </span>
        )}
      </TableCell>
      <TableCell>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!active}
            data-ocid={`access.copy_link_button.${pos}`}
            onClick={() => void copyLink(invite.code)}
          >
            <Copy className="size-3.5" aria-hidden="true" />
            复制链接
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            disabled={invite.revoked || busy}
            data-ocid={`access.revoke_button.${pos}`}
            onClick={() => onRevoke(invite.code)}
          >
            撤销
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

export default function InvitesPanel() {
  const invites = useListInvites();
  const revoke = useRevokeInvite();

  const handleCreated = (code: string) => {
    void copyLink(code);
  };

  const handleRevoke = (code: string) => {
    revoke.mutate(code, {
      onSuccess: () => toast.success("邀请链接已撤销,已加入的成员不受影响"),
      onError: (e) => toast.error(errorText(e)),
    });
  };

  return (
    <div>
      <CreateInviteForm onCreated={handleCreated} />
      <QueryBoundary
        query={invites}
        isEmpty={(rows) => rows.length === 0}
        emptyTitle="还没有邀请链接"
        emptyDescription="创建链接并发给同事,对方登录后会自动获得审核员权限。"
      >
        {(rows) => {
          const now = nowTimestamp();
          return (
            <Table data-ocid="access.invite_table">
              <TableHeader>
                <TableRow>
                  <TableHead>名称</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead className="text-right">已用 / 上限</TableHead>
                  <TableHead>过期时间</TableHead>
                  <TableHead>已加入成员</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((invite, idx) => (
                  <InviteRow
                    key={invite.code}
                    invite={invite}
                    pos={idx + 1}
                    now={now}
                    busy={revoke.isPending}
                    onRevoke={handleRevoke}
                  />
                ))}
              </TableBody>
            </Table>
          );
        }}
      </QueryBoundary>
    </div>
  );
}
