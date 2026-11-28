import { ToneBadge } from "@/components/Badges";
import { Button } from "@/components/ui/button";
import type { SuggestionDecision } from "@/lib/suggestionEngine";
import { Link } from "@tanstack/react-router";
import { HelpCircle, Link2Off, ShieldAlert } from "lucide-react";
import { SuggestionCard } from "./SuggestionCard";

/** Renders one decision. Non-suggestion results never present any reply text. */
export function DecisionView({ decision }: { decision: SuggestionDecision }) {
  if (decision.type === "groupNotMatched") {
    return (
      <div
        data-ocid="suggest.unmapped_state"
        className="flex flex-col items-center gap-2 rounded-lg border border-dashed bg-card px-4 py-10 text-center"
      >
        <div className="flex size-10 items-center justify-center rounded-md bg-muted text-muted-foreground">
          <Link2Off className="size-5" aria-hidden="true" />
        </div>
        <p className="font-display text-sm font-semibold">
          该群尚未建立对应关系
        </p>
        <p className="max-w-sm text-sm text-muted-foreground">
          群名在对应表中找不到,所以不显示任何建议。请先到群名对应表补充。
        </p>
        <Button asChild size="sm" variant="outline">
          <Link to="/groups" data-ocid="suggest.groups_link">
            前往群名对应表
          </Link>
        </Button>
      </div>
    );
  }

  if (decision.type === "mustTransfer") {
    return (
      <div
        role="alert"
        data-ocid="suggest.must_transfer_state"
        className="space-y-2 rounded-lg border-2 border-destructive bg-destructive/10 p-5"
      >
        <div className="flex items-center gap-2 text-destructive">
          <ShieldAlert className="size-6 shrink-0" aria-hidden="true" />
          <p className="font-display text-lg font-semibold">须转人工</p>
        </div>
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">事项:</span>
          <ToneBadge tone="escalated">
            {decision.label || decision.topic}
          </ToneBadge>
        </p>
        <p className="break-words text-sm">
          <span className="text-muted-foreground">原因:</span>
          {decision.reasonZh}
        </p>
      </div>
    );
  }

  if (decision.type === "insufficient") {
    return (
      <div
        data-ocid="suggest.insufficient_state"
        className="space-y-2 rounded-lg border-2 border-border bg-muted/50 p-5"
      >
        <div className="flex items-center gap-2">
          <HelpCircle
            className="size-6 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="font-display text-lg font-semibold">
            依据不足,请转人工
          </p>
        </div>
        {decision.topicLabel && (
          <p className="text-sm text-muted-foreground">
            相近事项:{decision.topicLabel}
          </p>
        )}
      </div>
    );
  }

  return (
    <div data-ocid="suggest.suggestions_list" className="space-y-3">
      <p className="text-sm text-muted-foreground">
        客户:{decision.customerName} · 事项:{decision.scenario.topicLabel} · 共{" "}
        {decision.suggestions.length} 个建议,仅复制,不会发送
      </p>
      {decision.suggestions.map((item, i) => (
        <SuggestionCard key={item.option.id} item={item} index={i + 1} />
      ))}
    </div>
  );
}
