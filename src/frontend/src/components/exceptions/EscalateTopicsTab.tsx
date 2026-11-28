import { EscalateTopic } from "@/backend";
import { ToneBadge } from "@/components/Badges";
import { Panel } from "@/components/PageHeader";
import { QueryBoundary } from "@/components/StateViews";
import { useMustEscalateTopics } from "@/hooks/useKnowledge";
import { ESCALATE_TOPIC_LABEL } from "@/lib/labels";

const TOPIC_EXPLANATION: Record<EscalateTopic, string> = {
  [EscalateTopic.quote]:
    "报价涉及价格与利润,只能由有权拍板的人确认,不给任何价格或折扣口径。",
  [EscalateTopic.refund]:
    "退款是否成立、金额与时点都需人工核实,不承诺退款结果。",
  [EscalateTopic.compensation]:
    "赔偿涉及责任认定与金额,不承诺任何赔付或补偿方案。",
  [EscalateTopic.billingDispute]:
    "账单争议需要对账与财务确认,不对金额对错表态。",
  [EscalateTopic.paymentOrCredit]:
    "付款、账期与授信关乎资金风险,不承诺放款、延期或额度。",
  [EscalateTopic.cancellationOrInterception]:
    "取消或拦截取决于货物当前节点,需人工确认是否来得及,不承诺成功。",
  [EscalateTopic.majorComplaint]:
    "重大投诉需要负责人亲自跟进,不用模板安抚或下结论。",
  [EscalateTopic.stockOrArrivalCommitment]:
    "库存与到货时间随实际情况变化,不承诺有货、日期或时效。",
  [EscalateTopic.policyException]:
    "政策例外只能由有权拍板人批准,不暗示可以破例。",
  [EscalateTopic.privacyRisk]:
    "涉及隐私或敏感信息时立即转人工,不复述、不确认、不扩散。",
};

export function EscalateTopicsTab() {
  const query = useMustEscalateTopics();
  return (
    <Panel title="必须转人工的场景">
      <div className="border-b bg-muted/40 px-4 py-3 text-sm">
        以下场景一律转人工处理。影子回复遇到这些场景只给出转人工的理由与待补信息,
        <strong className="font-semibold">不生成任何承诺性草稿</strong>
        ,也不会向客户发送内容。
      </div>
      <QueryBoundary
        query={query}
        isEmpty={(topics) => topics.length === 0}
        emptyTitle="暂无转人工场景"
      >
        {(topics) => (
          <ul className="divide-y" data-ocid="escalate.list">
            {topics.map((topic, index) => (
              <li
                key={topic}
                data-ocid={`escalate.item.${index + 1}`}
                className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:gap-4"
              >
                <div className="flex w-52 shrink-0 items-center gap-2">
                  <ToneBadge tone="escalated">转人工</ToneBadge>
                  <span className="font-display text-sm font-semibold">
                    {ESCALATE_TOPIC_LABEL[topic]}
                  </span>
                </div>
                <p className="min-w-0 text-sm text-muted-foreground">
                  {TOPIC_EXPLANATION[topic]}
                </p>
              </li>
            ))}
          </ul>
        )}
      </QueryBoundary>
    </Panel>
  );
}
