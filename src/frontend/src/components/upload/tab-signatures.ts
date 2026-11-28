import type { HeaderSignature } from "@/lib/csv";

/** How one exported tab is recognised: by header text found in the file, never by column number. */
export interface TabSignature extends HeaderSignature {
  /** Tab name stored in the backend. */
  tab: string;
  /** Hidden in the source workbook; the backend treats it as a stale snapshot. */
  hidden?: boolean;
}

export const TAB_SIGNATURES: readonly TabSignature[] = [
  {
    tab: "导出索引",
    required: ["CSV 文件", "原工作表", "原状态"],
  },
  {
    tab: "决策罗盘与工作事件明细",
    required: ["群名称 / 主要客户", "核心工作事件", "最后消息更新时间"],
  },
  {
    tab: "客服问题抓包与待拍板专项",
    required: ["日期", "严重度", "维度", "问题一句话"],
  },
  {
    tab: "客户资料与体量台账(辅助)",
    required: ["客户等级", "当前风险", "周期单量与采购规模", "账款与余额"],
  },
  {
    tab: "每日总结",
    required: ["发布日", "沟通区间", "业务摘要", "发布键"],
  },
  {
    tab: "案例总结",
    required: ["案例键", "案例类型", "关键处置", "事实原话"],
  },
  {
    tab: "群成员",
    required: ["稳定成员键", "号码", "显示名称", "角色"],
  },
  {
    tab: "原生消息",
    required: [
      "消息版本键",
      "消息时间",
      "发言人",
      "正文",
      "原生消息ID",
      "群JID",
    ],
  },
  {
    tab: "采集状态",
    required: ["群JID", "已接收消息数", "采集状态", "历史完整性"],
  },
  {
    tab: "更新日志",
    required: ["提交ID", "事件时间", "摘要", "轮次ID"],
  },
  {
    tab: "工作方法",
    required: ["项目", "规则"],
    exact: true,
  },
  {
    tab: "群客户一览(隐藏)",
    required: ["群名称", "业务线", "主要客户1", "推荐处置方案"],
    hidden: true,
  },
  {
    tab: "我方公司人员",
    required: ["姓名", "WA名", "电话", "岗位"],
  },
];

export const EXPECTED_FILE_COUNT = TAB_SIGNATURES.length;
export const OVERLAP_HOURS = 48;
