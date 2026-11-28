import {
  ApprovalStatus,
  CaseStatus,
  EscalateTopic,
  ExceptionKind,
  InviteStatus,
  KnowledgeStatus,
  RedeemResult,
  ReviewAction,
  ReviewState,
  ReviewTarget,
  RevisionAction,
  RevisionTarget,
  RiskLevel,
  ShadowLabel,
  ShadowOutcome,
  StepState,
  UploadStatus,
  UserRole,
} from "@/backend";
import type { AppRole, NavItem } from "./types";

export const APP_NAME = "GoShipPro 客户回复知识库";
export const APP_SHORT_NAME = "GoShipPro";
export const APP_SUBTITLE = "客户回复知识库";
export const FOOTER_NOTICE = "只读 · 已脱敏 · 不外发";

export const NAV_ITEMS: NavItem[] = [
  { path: "/", label: "总览", description: "整体进度、待办与每周审核概况" },
  {
    path: "/upload",
    label: "上传与数据字典",
    description: "上传 CSV、查看数据字典与覆盖报告",
  },
  { path: "/cases", label: "案例库", description: "脱敏后的事件案例与时间线" },
  {
    path: "/rules",
    label: "规则与模板",
    description: "待审规则与客户回复模板",
  },
  {
    path: "/plans",
    label: "处理方案中心",
    description: "按场景整理的最优回复方案,每次 1-3 个选项",
  },
  {
    path: "/groups",
    label: "群名对应表",
    description: "维护群名与客户的对应关系,插件靠它识别客户",
  },
  {
    path: "/plugin",
    label: "插件知识包",
    description: "导出已批准方案与转人工清单,供 Chrome 插件使用",
  },
  {
    path: "/suggest",
    label: "按群名建议",
    description: "按群名排好的建议,可一键复制,不自动发送",
  },
  {
    path: "/feedback",
    label: "选择与修改记录",
    description: "插件记录的建议选择与改动,审核后用于优化",
  },
  {
    path: "/exceptions",
    label: "冲突与升级",
    description: "冲突、缺失信息与必须转人工的场景",
  },
  {
    path: "/shadow",
    label: "影子回复",
    description: "只记录、不外发的回复草稿",
  },
  {
    path: "/eval",
    label: "评分与版本",
    description: "评测用例、评分、版本记录与快照",
  },
  {
    path: "/export",
    label: "导出与交接",
    description: "随时导出已有成果的交接包",
  },
  {
    path: "/project-plan",
    label: "项目规划",
    description: "知识库后续更新与功能规划",
  },
  {
    path: "/manual",
    label: "执行手册 v2",
    description: "工作标准、流程与验收标准",
  },
  {
    path: "/access",
    label: "用户审批",
    description: "审批访问申请、管理成员与角色",
    adminOnly: true,
  },
];

export function navItemForPath(pathname: string): NavItem {
  const match = NAV_ITEMS.find((item) =>
    item.path === "/" ? pathname === "/" : pathname.startsWith(item.path),
  );
  return match ?? NAV_ITEMS[0];
}

export const APP_ROLE_LABEL: Record<AppRole, string> = {
  admin: "管理员",
  reviewer: "审核员",
};

export const APP_ROLE_HINT: Record<AppRole, string> = {
  admin: "可查看原始证据层并审批用户",
  reviewer: "可审核案例、规则与模板",
};

export const USER_ROLE_LABEL: Record<UserRole, string> = {
  [UserRole.admin]: "管理员",
  [UserRole.user]: "审核员",
  [UserRole.guest]: "访客",
};

export const APPROVAL_STATUS_LABEL: Record<ApprovalStatus, string> = {
  [ApprovalStatus.pending]: "待审批",
  [ApprovalStatus.approved]: "已通过",
  [ApprovalStatus.rejected]: "已拒绝",
};

export const INVITE_STATUS_LABEL: Record<InviteStatus, string> = {
  [InviteStatus.valid]: "有效",
  [InviteStatus.expired]: "已过期",
  [InviteStatus.revoked]: "已撤销",
  [InviteStatus.usedUp]: "次数已用完",
  [InviteStatus.invalid]: "无效",
};

export const REDEEM_RESULT_LABEL: Record<RedeemResult, string> = {
  [RedeemResult.joined]: "已加入",
  [RedeemResult.alreadyMember]: "已是成员",
  [RedeemResult.blocked]: "访问已被移除",
  [RedeemResult.expired]: "链接已过期",
  [RedeemResult.revoked]: "链接已撤销",
  [RedeemResult.usedUp]: "链接次数已用完",
  [RedeemResult.invalid]: "链接无效",
};

export const RISK_LABEL: Record<RiskLevel, string> = {
  [RiskLevel.high]: "高风险",
  [RiskLevel.medium]: "中风险",
  [RiskLevel.low]: "低风险",
};

export const CASE_STATUS_LABEL: Record<CaseStatus, string> = {
  [CaseStatus.unanswered]: "未回复",
  [CaseStatus.acknowledged]: "已确认收到",
  [CaseStatus.unverified]: "未核实",
  [CaseStatus.waitingInternal]: "等待内部",
  [CaseStatus.waitingCustomer]: "等待客户",
  [CaseStatus.substantiveReply]: "已实质回复",
  [CaseStatus.handledAwaitingNotice]: "已处理待通知",
  [CaseStatus.closed]: "已关闭",
};

export const REVIEW_STATE_LABEL: Record<ReviewState, string> = {
  [ReviewState.draft]: "草稿",
  [ReviewState.pendingReview]: "待审",
  [ReviewState.sentBack]: "已退回",
  [ReviewState.approved]: "已通过",
  [ReviewState.rejected]: "已驳回",
};

export const KNOWLEDGE_STATUS_LABEL: Record<KnowledgeStatus, string> = {
  [KnowledgeStatus.draft]: "草稿",
  [KnowledgeStatus.pendingReview]: "待审",
  [KnowledgeStatus.approved]: "已通过",
  [KnowledgeStatus.paused]: "已暂停",
  [KnowledgeStatus.expired]: "已过期",
};

export const REVIEW_TARGET_LABEL: Record<ReviewTarget, string> = {
  [ReviewTarget.caseItem]: "案例",
  [ReviewTarget.rule]: "规则",
  [ReviewTarget.template]: "模板",
};

export const REVIEW_ACTION_LABEL: Record<ReviewAction, string> = {
  [ReviewAction.approve]: "通过",
  [ReviewAction.reject]: "驳回",
  [ReviewAction.sendBack]: "退回修改",
};

export const REVISION_ACTION_LABEL: Record<RevisionAction, string> = {
  [RevisionAction.created]: "创建",
  [RevisionAction.updated]: "更新",
  [RevisionAction.approved]: "通过",
  [RevisionAction.rejected]: "驳回",
  [RevisionAction.sentBack]: "退回",
  [RevisionAction.paused]: "暂停",
  [RevisionAction.expired]: "过期",
  [RevisionAction.rolledBack]: "回滚",
};

export const REVISION_TARGET_LABEL: Record<RevisionTarget, string> = {
  [RevisionTarget.caseItem]: "案例",
  [RevisionTarget.rule]: "规则",
  [RevisionTarget.template]: "模板",
  [RevisionTarget.snapshot]: "快照",
};

export const EXCEPTION_KIND_LABEL: Record<ExceptionKind, string> = {
  [ExceptionKind.conflict]: "信息冲突",
  [ExceptionKind.missing]: "信息缺失",
};

export const SHADOW_OUTCOME_LABEL: Record<ShadowOutcome, string> = {
  [ShadowOutcome.draft]: "生成草稿",
  [ShadowOutcome.escalate]: "转人工",
};

export const SHADOW_LABEL_LABEL: Record<ShadowLabel, string> = {
  [ShadowLabel.correct]: "判断正确",
  [ShadowLabel.wrong]: "判断错误",
};

export const STEP_STATE_LABEL: Record<StepState, string> = {
  [StepState.notStarted]: "未开始",
  [StepState.inProgress]: "进行中",
  [StepState.partial]: "部分完成",
  [StepState.done]: "已完成",
};

export const UPLOAD_STATUS_LABEL: Record<UploadStatus, string> = {
  [UploadStatus.open]: "上传中",
  [UploadStatus.finished]: "已完成",
};

/** Topics that are always handed to a human, never answered by the agent. */
export const ESCALATE_TOPIC_LABEL: Record<EscalateTopic, string> = {
  [EscalateTopic.compensation]: "赔偿",
  [EscalateTopic.privacyRisk]: "隐私风险",
  [EscalateTopic.billingDispute]: "账单争议",
  [EscalateTopic.stockOrArrivalCommitment]: "库存或到货承诺",
  [EscalateTopic.cancellationOrInterception]: "取消或拦截",
  [EscalateTopic.quote]: "报价",
  [EscalateTopic.policyException]: "政策例外",
  [EscalateTopic.paymentOrCredit]: "付款或授信",
  [EscalateTopic.majorComplaint]: "重大投诉",
  [EscalateTopic.refund]: "退款",
};

export const EXPECTED_ACTION_LABEL = {
  reply: "应回复",
  escalate: "应转人工",
} as const;

export const COMMON_LABEL = {
  loading: "加载中…",
  empty: "暂无数据",
  error: "加载失败",
  retry: "重试",
  save: "保存",
  cancel: "取消",
  confirm: "确认",
  search: "搜索",
  total: "共",
  noValue: "—",
} as const;
