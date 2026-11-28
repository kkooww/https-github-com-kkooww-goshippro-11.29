import { EscalateTopic } from "@/backend";
import { fileStamp } from "@/lib/exporters";
import { ESCALATE_TOPIC_LABEL } from "@/lib/labels";
import {
  type Scenario,
  approvedOptions,
  isCommonScope,
  maskSensitive,
} from "@/lib/planCenter";
import {
  COMMON_CUSTOMER_KEY,
  PACK_FORMAT_VERSION,
  type PackGroup,
  type PackMustEscalate,
  type PackScenario,
  type PluginPack,
} from "@/lib/pluginTypes";

/** One row of the group-name to customer table, as used for the pack. */
export interface PackGroupInput {
  groupName: string;
  customerName: string;
  customerKey?: string;
}

export interface BuildPackInput {
  scenarios: Scenario[];
  groups: PackGroupInput[];
  escalateTopics: EscalateTopic[];
  version: string;
  generatedAt?: Date;
}

/** Trim, collapse whitespace, lower-case. */
export function normalizeName(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

/* ---------- Must-escalate keyword lists ---------- */

const ESCALATE_KEYWORDS: Record<EscalateTopic, string[]> = {
  [EscalateTopic.quote]: [
    "报价",
    "多少钱",
    "价格",
    "运费多少",
    "折扣",
    "优惠价",
    "quote",
    "quotation",
    "price",
    "how much",
    "rate card",
    "discount",
  ],
  [EscalateTopic.refund]: [
    "退款",
    "退钱",
    "退还",
    "退费",
    "refund",
    "money back",
    "reimburse",
  ],
  [EscalateTopic.compensation]: [
    "赔偿",
    "赔付",
    "理赔",
    "索赔",
    "补偿",
    "compensation",
    "compensate",
    "claim",
    "indemnity",
  ],
  [EscalateTopic.billingDispute]: [
    "账单有误",
    "账单争议",
    "多收费",
    "多收了",
    "重复收费",
    "对账",
    "发票有误",
    "billing dispute",
    "overcharged",
    "double charged",
    "wrong invoice",
    "incorrect bill",
  ],
  [EscalateTopic.paymentOrCredit]: [
    "付款",
    "欠款",
    "账期",
    "授信",
    "信用额度",
    "充值",
    "余额不足",
    "payment",
    "credit limit",
    "credit line",
    "overdue",
    "top up",
    "wire transfer",
  ],
  [EscalateTopic.cancellationOrInterception]: [
    "取消订单",
    "取消发货",
    "拦截",
    "截停",
    "撤回订单",
    "退回发件人",
    "cancel",
    "cancellation",
    "intercept",
    "stop shipment",
    "return to sender",
  ],
  [EscalateTopic.majorComplaint]: [
    "投诉",
    "举报",
    "太差了",
    "非常不满",
    "律师",
    "起诉",
    "complaint",
    "complain",
    "unacceptable",
    "lawyer",
    "legal action",
    "sue",
  ],
  [EscalateTopic.stockOrArrivalCommitment]: [
    "什么时候到",
    "几号到",
    "能否保证到",
    "保证送达",
    "有没有货",
    "有库存吗",
    "库存",
    "何时到货",
    "when will it arrive",
    "guarantee delivery",
    "in stock",
    "stock available",
    "eta",
    "delivery date",
  ],
  [EscalateTopic.policyException]: [
    "例外",
    "特批",
    "特殊处理",
    "破例",
    "免除",
    "豁免",
    "exception",
    "special approval",
    "waive",
    "make an exception",
  ],
  [EscalateTopic.privacyRisk]: [
    "隐私",
    "泄露",
    "个人信息",
    "收件人信息",
    "身份证",
    "护照",
    "privacy",
    "data leak",
    "personal information",
    "passport",
    "id card",
  ],
};

const ESCALATE_REASON: Record<EscalateTopic, string> = {
  [EscalateTopic.quote]:
    "涉及报价或价格,只能由负责人按客户协议核对后答复,客服不得直接给出数字。",
  [EscalateTopic.refund]: "涉及退款,需负责人核实并决定,客服不得承诺退款。",
  [EscalateTopic.compensation]:
    "涉及赔偿或理赔,需负责人判断责任与金额,客服不得作出承诺。",
  [EscalateTopic.billingDispute]:
    "涉及账单争议,需财务或负责人核对账目,客服不得自行解释或调整。",
  [EscalateTopic.paymentOrCredit]:
    "涉及付款、账期或授信,需负责人核对客户账户后处理。",
  [EscalateTopic.cancellationOrInterception]:
    "涉及取消或拦截运单,需先确认货物状态与可行性,由负责人决定。",
  [EscalateTopic.majorComplaint]:
    "客户出现重大投诉或升级迹象,需负责人亲自跟进,避免错误措辞扩大风险。",
  [EscalateTopic.stockOrArrivalCommitment]:
    "涉及库存或到货时间承诺,需向仓库或承运方确认后由负责人答复,不得保证时效。",
  [EscalateTopic.policyException]:
    "涉及政策例外或特批,只有有权拍板的人可以决定。",
  [EscalateTopic.privacyRisk]:
    "涉及隐私或个人信息风险,需负责人评估,客服不得转发或确认任何个人信息。",
};

export function buildMustEscalate(
  topics: EscalateTopic[] = Object.values(EscalateTopic),
): PackMustEscalate[] {
  return topics.map((topic) => ({
    topic,
    label: ESCALATE_TOPIC_LABEL[topic],
    keywords: [...ESCALATE_KEYWORDS[topic]],
    reasonZh: ESCALATE_REASON[topic],
  }));
}

/* ---------- Pack building ---------- */

export function customerKeyOf(group: PackGroupInput): string {
  const key = (group.customerKey ?? "").trim();
  return key !== "" ? key : normalizeName(group.customerName);
}

function validGroups(groups: PackGroupInput[]): PackGroup[] {
  const seen = new Set<string>();
  const out: PackGroup[] = [];
  for (const g of groups) {
    const groupName = g.groupName.trim();
    const customerName = g.customerName.trim();
    if (groupName === "" || customerName === "") continue;
    const norm = normalizeName(groupName);
    if (seen.has(norm)) continue;
    seen.add(norm);
    out.push({
      groupName,
      customerName,
      customerKey: customerKeyOf({ ...g, groupName, customerName }),
    });
  }
  return out;
}

const KEYWORD_SPLIT = /[,;\uFF0C\u3001\uFF1B/|\n]+/;

function keywordList(scenario: Scenario, options: { trigger: string }[]) {
  const raw = [
    scenario.topic,
    ...options.flatMap((o) => o.trigger.split(KEYWORD_SPLIT)),
  ];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const text = maskSensitive(item.replace(/[「」"']/g, "").trim());
    if (text.length < 2 || text.length > 30 || text.includes("已隐藏"))
      continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out;
}

/** Combines option id and version, e.g. `r1-t2@v3`; changes whenever the template is revised. */
export function optionKey(option: { key: string; version: bigint }): string {
  return `${option.key}@v${option.version.toString()}`;
}

export function makePackVersion(date: Date = new Date()): string {
  return fileStamp(date);
}

export function buildPluginPack(input: BuildPackInput): PluginPack {
  const groups = validGroups(input.groups);
  const customerByScope = new Map<string, string>();
  for (const g of groups) {
    for (const candidate of [g.customerKey, g.customerName]) {
      const norm = normalizeName(candidate);
      if (!customerByScope.has(norm)) customerByScope.set(norm, g.customerKey);
    }
  }

  const generatedAt = input.generatedAt ?? new Date();
  // Expired options (including expired reply options) never reach the plugin.
  const now = BigInt(generatedAt.getTime()) * 1_000_000n;
  const scenarios: PackScenario[] = [];
  for (const scenario of input.scenarios) {
    if (!scenario.evidenceSufficient) continue;
    const options = approvedOptions(scenario, now);
    if (options.length === 0) continue;
    const customerKey = isCommonScope(scenario.scope)
      ? COMMON_CUSTOMER_KEY
      : customerByScope.get(normalizeName(scenario.scope));
    if (customerKey === undefined) continue;
    const packOptions = options
      .map((o, index) => ({
        id: optionKey(o),
        label: `选项 ${index + 1}`,
        language: maskSensitive(o.language),
        draft: maskSensitive(o.draft),
        rationaleZh: maskSensitive(o.rationale.join("\n")),
        sources: o.sources.map((s) => ({
          kind: s.kind,
          id: s.id,
          title: maskSensitive(s.title),
          approvedStatus: s.approvedStatus,
          version: s.version,
        })),
      }))
      .filter((o) => o.draft.trim() !== "");
    if (packOptions.length === 0) continue;
    const topic = maskSensitive(scenario.topic);
    scenarios.push({
      id: scenario.id,
      customerKey,
      topic,
      topicLabel: topic,
      keywords: keywordList(scenario, options),
      evidenceSufficient: true,
      options: packOptions,
    });
  }

  return {
    formatVersion: PACK_FORMAT_VERSION,
    packVersion: input.version,
    generatedAt: generatedAt.toISOString(),
    groups,
    scenarios,
    mustEscalate: buildMustEscalate([
      ...new Set([...Object.values(EscalateTopic), ...input.escalateTopics]),
    ]),
  };
}

/** Ids of all approved options in the pack (what recordPackExport stores). */
export function packOptionIds(pack: PluginPack): string[] {
  return pack.scenarios.flatMap((s) => s.options.map((o) => o.id));
}

/** Count of approved options that are new or changed since the last export. */
export function diffAgainstLast(
  pack: PluginPack,
  lastApprovedOptionIds: string[],
): number {
  const last = new Set(lastApprovedOptionIds);
  return packOptionIds(pack).filter((id) => !last.has(id)).length;
}
