import { PageHeader, Panel } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/StateViews";
import { DecisionView } from "@/components/suggest/DecisionView";
import { GroupPicker } from "@/components/suggest/GroupPicker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { usePluginPack } from "@/hooks/usePluginData";
import { navItemForPath } from "@/lib/labels";
import { decideSuggestion, previewForGroup } from "@/lib/suggestionEngine";
import { Link } from "@tanstack/react-router";
import { MessageSquareText } from "lucide-react";
import { useId, useMemo, useState } from "react";

export default function SuggestPage() {
  const nav = navItemForPath("/suggest");
  const { pack, isLoading, isError, error, refetch } = usePluginPack();
  const [groupName, setGroupName] = useState("");
  const [message, setMessage] = useState("");
  const messageId = useId();

  const decision = useMemo(() => {
    if (!pack || groupName.trim() === "") return undefined;
    if (message.trim() === "") return previewForGroup(pack, groupName);
    return decideSuggestion(pack, groupName, message);
  }, [pack, groupName, message]);

  function renderBody() {
    if (isError) return <ErrorState error={error} onRetry={refetch} />;
    if (isLoading || !pack) return <LoadingState rows={4} />;
    if (pack.groups.length === 0) {
      return (
        <EmptyState
          title="还没有群名对应关系"
          description="先在群名对应表里添加群名与客户,才能按群名给出建议。"
          action={
            <Button asChild size="sm" variant="outline">
              <Link to="/groups" data-ocid="suggest.empty_groups_link">
                前往群名对应表
              </Link>
            </Button>
          }
        />
      );
    }
    return (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Panel title="群名与客户消息" bodyClassName="space-y-4 p-4">
          <GroupPicker
            groups={pack.groups}
            value={groupName}
            onChange={setGroupName}
          />
          <div className="space-y-2">
            <Label htmlFor={messageId}>客户最新消息</Label>
            <Textarea
              id={messageId}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="粘贴或输入客户的最新消息"
              rows={6}
              data-ocid="suggest.message_textarea"
            />
          </div>
        </Panel>

        <div data-ocid="suggest.result_panel" aria-live="polite">
          {decision ? (
            <DecisionView decision={decision} />
          ) : (
            <EmptyState
              icon={<MessageSquareText className="size-5" aria-hidden="true" />}
              title="等待输入"
              description="选择群名并粘贴客户消息,建议会即时显示在这里。"
              className="rounded-lg border border-dashed bg-card"
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div data-ocid="suggest.page" className="space-y-4">
      <PageHeader title={nav.label} description={nav.description} />
      {renderBody()}
    </div>
  );
}
