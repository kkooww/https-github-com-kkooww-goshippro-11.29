import Array "mo:core/Array";
import Iter "mo:core/Iter";
import List "mo:core/List";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Text "mo:core/Text";
import Types "../types/common";
import T "ingest-text";

module {
  type Field = Types.StandardField;
  type TabStd = Types.TabStandard;

  let headerRule : Text = "在文件前 60 行中查找表头行:表头文字规范化(转小写,去掉空格、下划线、连字符、换行)后包含识别表头即算命中,取命中最多的一行;数据行从表头下一行开始,与表头完全相同的重复表头行不计入数据。列按表头文字识别,绝不按固定列号。";
  let timeFormatText : Text = "YYYY-MM-DD HH:mm[:ss[.fff]]、YYYY/MM/DD HH:mm、YYYY-MM-DDTHH:mm:ss[.fff][Z|+hh:mm],也接受 Unix 秒/毫秒时间戳;只有日期时按当天 00:00";
  let timeZoneText : Text = "北京时间 UTC+8:没有时区后缀(无偏移)按 UTC+8;带 Z/UTC 或 +hh:mm 的按各自偏移换算";
  let rowDedup : Text = "无原生主键时按整行内容指纹(页签 + 全部单元格的 64 位哈希)去重:重复行只计数,不重复写入";
  let timeFmt : Text = "时间:见本页签时间格式,无偏移按 UTC+8";
  let textFmt : Text = "文本";
  let numFmt : Text = "非负整数(可带千分位)";

  // ---- backend recognition keyword lists (copied from lib/ingest.mo specFor / groupNameWords; keep in sync)
  let groupKeyWords : [Text] = ["群键", "groupkey", "群key", "groupjid", "群jid", "群组jid", "群聊jid", "chatjid", "remotejid", "群id", "groupid"];
  let groupKeyNot : [Text] = ["成员", "发言", "sender", "member"];
  let phoneWords : [Text] = ["手机", "电话", "phone", "mobile", "whatsapp", "号码", "number", "jid", "账号"];
  let phoneNot : [Text] = ["群", "group"];
  let nameWords : [Text] = ["姓名", "名字", "昵称", "显示名", "名称", "name", "nick", "display"];
  let nameNot : [Text] = ["群", "group", "客户", "customer", "公司", "company", "手机", "电话", "phone"];
  let roleWords : [Text] = ["角色", "岗位", "职责", "职位", "身份", "role", "position", "title", "side"];
  let roleNot : [Text] = ["权限", "审批"];
  let authWords : [Text] = ["拍板", "审批", "决策", "权限", "authority", "approve", "decision"];
  let customerWords : [Text] = ["客户名称", "客户简称", "客户名", "客户", "customer", "公司", "company", "account", "品牌"];
  let customerNot : [Text] = ["群", "group", "id", "编号", "负责", "owner", "等级", "经理", "manager", "归属", "销售", "风险", "规模", "账款", "余额"];
  let ownerWords : [Text] = ["默认归属", "默认负责", "负责人", "归属", "owner", "销售", "业务", "客服", "跟进", "assignee", "对接"];
  let ownerNot : [Text] = ["群", "group", "客户名", "customer", "业务线", "业务摘要"];
  let groupNameWords : [Text] = ["群名称", "群名", "群聊名称", "群组名称", "群标题", "会话名称", "groupname", "groupsubject", "chatname", "chattitle", "grouptitle", "subject"];
  let groupNameNot : [Text] = ["jid", "id", "编号", "成员", "member", "发言", "sender", "participant", "客户", "customer"];
  let versionWords : [Text] = ["消息版本键", "版本键", "versionkey"];

  // Fields whose sample value is a person / customer / group name: never shown, even masked.
  let personalFields : [Text] = ["发言人", "显示名称", "姓名", "WA名", "客户名称", "群名称/主要客户", "群名称", "主要客户1", "默认归属", "负责人", "待拍板人"];

  func req(name : Text, meaningZh : Text, headerSynonyms : [Text], excludedHeaderWords : [Text], valueFormat : Text) : Field {
    { name; meaningZh; requirement = #required; headerSynonyms; excludedHeaderWords; valueFormat };
  };

  func opt(name : Text, meaningZh : Text, headerSynonyms : [Text], excludedHeaderWords : [Text], valueFormat : Text) : Field {
    { name; meaningZh; requirement = #optional; headerSynonyms; excludedHeaderWords; valueFormat };
  };

  func mkTab(tabName : Text, purpose : Text, byName : [Text], byHeader : [Text], primaryKey : Text, dedupRule : Text, fields : [Field]) : TabStd {
    {
      tab = tabName;
      purpose;
      recognitionByName = byName;
      recognitionByHeader = byHeader;
      headerRowRule = if (tabName == "工作方法") {
        headerRule # "本页签表头很短,「项目」「规则」要求整格相等。";
      } else { headerRule };
      primaryKey;
      timeFormat = timeFormatText;
      timeZone = timeZoneText;
      dedupRule;
      fields;
    };
  };

  // 表格读取格式标准 v1: static definition of the 13 tabs (purpose, recognition, header row search in the
  // first 60 rows, primary key, time format / zone, dedup rule and standard fields).
  public func standard() : Types.ReadStandard {
    {
      version = "v1";
      effectiveDate = "2026-11-28";
      generalChatRules = [
        "去重键为 (群 JID, 原生消息 ID):同一键只保留一条消息记录,重复导入只计数不重复写入。",
        "同一键内容发生变化视为编辑:新内容作为新版本追加,形成版本链(previousVersionId 指向上一版本),只有最新版本为现行版本。",
        "撤回/删除的消息(撤回标记、消息类型或正文表明已撤回)永远不作为现行事实,只保留为历史版本。",
        "图片、语音、视频、文档等媒体消息正文为空时,标记「关键证据缺失」,不得据此推断事实。",
        "表头按文字识别(规范化后包含匹配,并排除干扰词),绝不按固定列号;列顺序变化不影响读取。",
        "时间没有时区后缀时按北京时间 UTC+8;带偏移的按偏移换算。增量上传带 48 小时重叠窗口,重叠部分按去重键去重。",
      ];
      conformanceLevels = [
        { level = #conformant; labelZh = "符合"; definitionZh = "全部必填字段都能识别,且没有缺失的可选字段和未识别的列。" },
        { level = #partial; labelZh = "部分符合"; definitionZh = "必填字段齐全,但缺少可选字段,或存在标准未覆盖的未识别列。" },
        { level = #nonConformant; labelZh = "不符合"; definitionZh = "缺少至少一个必填字段,或该页签未上传/无法识别。" },
      ];
      tabs = [
        mkTab(
          "导出索引",
          "记录本次导出包含哪些 CSV 文件、对应的原工作表及其状态(可见/隐藏),用于核对 13 份文件是否齐全。",
          ["导出索引"],
          ["CSV 文件", "原工作表", "原状态"],
          "CSV 文件(文件名)",
          rowDedup,
          [
            req("CSV文件", "导出的 CSV 文件名", ["csv文件"], [], textFmt),
            req("原工作表", "该 CSV 来源的原工作表名称", ["原工作表"], [], textFmt),
            req("原状态", "原工作表状态(可见/隐藏等)", ["原状态"], [], "文本:可见/隐藏"),
            opt("行数", "导出时该工作表的数据行数", ["行数", "记录数", "rows"], [], numFmt),
            opt("导出时间", "导出发生的时间", ["导出时间", "exportedat"], [], timeFmt),
          ],
        ),
        mkTab(
          "决策罗盘与工作事件明细",
          "按群/主要客户汇总的核心工作事件及最新进展,用于掌握每个群当前需要决策的事项。",
          ["决策罗盘", "工作事件明细"],
          ["群名称 / 主要客户", "核心工作事件", "最后消息更新时间"],
          "无原生主键:群名称 / 主要客户 + 核心工作事件",
          rowDedup,
          [
            req("群名称/主要客户", "WhatsApp 群名称及其主要客户", ["群名称/主要客户"], [], textFmt),
            req("核心工作事件", "该群当前的核心工作事件描述", ["核心工作事件"], [], textFmt),
            req("最后消息更新时间", "该群最后一条消息的时间", ["最后消息更新时间"], [], timeFmt),
            opt("群JID", "群的原始 JID(仅管理员可见)", T.jidWords, T.jidNot, "文本:数字@g.us"),
            opt("负责人", "事项负责人", ownerWords, ownerNot, textFmt),
            opt("状态", "事项当前状态", ["状态", "status"], ["采集"], textFmt),
          ],
        ),
        mkTab(
          "客服问题抓包与待拍板专项",
          "客服过程中发现的问题及需要有权人拍板的事项,按日期和严重度排列。",
          ["客服问题抓包", "待拍板专项"],
          ["日期", "严重度", "维度", "问题一句话"],
          "无原生主键:日期 + 问题一句话",
          rowDedup,
          [
            req("日期", "问题发现的日期", ["日期"], [], timeFmt),
            req("严重度", "问题严重程度", ["严重度"], [], "文本:高/中/低"),
            req("维度", "问题所属维度(如物流、价格、质量)", ["维度"], [], textFmt),
            req("问题一句话", "用一句话描述的问题", ["问题一句话"], [], textFmt),
            opt("待拍板人", "需要拍板的有权人", ["待拍板人", "拍板人", "决策人", "审批人"], [], textFmt),
            opt("群名称", "问题所在的群名称", groupNameWords, groupNameNot, textFmt),
          ],
        ),
        mkTab(
          "客户资料与体量台账(辅助)",
          "客户等级、风险、体量与账款的辅助台账;含群键时还用于把群匹配到客户及默认归属。",
          ["客户资料与体量台账", "体量台账", "客户资料"],
          ["客户等级", "当前风险", "周期单量与采购规模", "账款与余额"],
          "群键(如有);否则无原生主键",
          rowDedup,
          [
            req("客户等级", "客户等级(如 A/B/C)", ["客户等级"], [], textFmt),
            req("当前风险", "客户当前风险说明", ["当前风险"], [], textFmt),
            req("周期单量与采购规模", "周期订单量与采购规模", ["周期单量与采购规模"], [], textFmt),
            req("账款与余额", "账款与余额(敏感,检索层脱敏为[金额])", ["账款与余额"], [], "文本:含金额,脱敏显示"),
            opt("群键", "客户对应群的键或 JID,用于群-客户匹配", groupKeyWords, groupKeyNot, textFmt),
            opt("客户名称", "客户名称或简称", customerWords, customerNot, textFmt),
            opt("默认归属", "默认负责的我方人员", ownerWords, ownerNot, textFmt),
            opt("群名称", "客户对应的群名称", groupNameWords, groupNameNot, textFmt),
          ],
        ),
        mkTab(
          "每日总结",
          "按发布日汇总的业务摘要,用于快速了解每天的沟通重点。",
          ["每日总结"],
          ["发布日", "沟通区间", "业务摘要", "发布键"],
          "发布键",
          "按发布键识别同一条总结;重复行按整行内容指纹去重。本页签可能混用 +08:00 与 UTC(Z) 两种写法,按各自偏移换算",
          [
            req("发布日", "总结发布的日期", ["发布日"], [], timeFmt),
            req("沟通区间", "本次总结覆盖的沟通起止时间", ["沟通区间"], [], "文本:起止时间"),
            req("业务摘要", "当天业务摘要", ["业务摘要"], [], textFmt),
            req("发布键", "总结的唯一键", ["发布键"], [], textFmt),
          ],
        ),
        mkTab(
          "案例总结",
          "已整理的处置案例:案例类型、关键处置和事实原话,是案例库与规则的来源。",
          ["案例总结"],
          ["案例键", "案例类型", "关键处置", "事实原话"],
          "案例键",
          "按案例键识别同一案例;重复行按整行内容指纹去重",
          [
            req("案例键", "案例的唯一键", ["案例键"], [], textFmt),
            req("案例类型", "案例类型", ["案例类型"], [], textFmt),
            req("关键处置", "案例的关键处置方式", ["关键处置"], [], textFmt),
            req("事实原话", "支撑案例的原话引用(检索层脱敏)", ["事实原话"], [], "文本:原话,脱敏显示"),
            opt("群名称", "案例所在群名称", groupNameWords, groupNameNot, textFmt),
            opt("时间", "案例发生时间", T.timeWords, T.timeNot, timeFmt),
          ],
        ),
        mkTab(
          "群成员",
          "每个群的成员号码、显示名称与角色,用于识别发言人是我方还是客户。",
          ["群成员"],
          ["稳定成员键", "号码", "显示名称", "角色"],
          "稳定成员键",
          "按稳定成员键识别同一成员;重复行按整行内容指纹去重",
          [
            req("稳定成员键", "成员的稳定唯一键", ["稳定成员键", "成员键"], [], textFmt),
            req("号码", "成员电话号码或 JID(检索层脱敏)", phoneWords, phoneNot, "文本:国际区号号码或 JID"),
            req("显示名称", "成员在群内的显示名称", nameWords, nameNot, textFmt),
            req("角色", "成员角色(我方/客户等)", roleWords, roleNot, "文本:我方/客户/外部等"),
            opt("群键", "成员所在群的键或 JID", groupKeyWords, groupKeyNot, textFmt),
          ],
        ),
        mkTab(
          "原生消息",
          "WhatsApp 群原生聊天消息,是案例、规则和回复方案的原始证据(原始内容仅管理员可见)。",
          ["原生消息"],
          ["消息版本键", "消息时间", "发言人", "正文", "原生消息ID", "群JID"],
          "(群 JID, 原生消息 ID);消息版本键标识单个版本",
          "按 (群 JID, 原生消息 ID) 去重;同键内容变化形成编辑版本链;撤回版本不作现行事实",
          [
            req("群JID", "群 JID(原始标识,仅管理员可见)", T.jidWords, T.jidNot, "文本:数字@g.us"),
            req("原生消息ID", "原生消息 ID(与群 JID 组成去重键)", T.msgWords, T.msgNot, textFmt),
            req("消息时间", "消息发送时间", T.timeWords, T.timeNot, timeFmt),
            req("发言人", "发言人(电话/JID/显示名,检索层脱敏)", T.senderWords, T.senderNot, textFmt),
            req("正文", "消息正文(可能含电话、金额、引用,检索层脱敏)", T.bodyWords, T.bodyNot, "文本:媒体消息可为空,空时标记「关键证据缺失」"),
            req("消息版本键", "单个消息版本的键", versionWords, [], textFmt),
            opt("消息类型", "消息类型(文本/图片/语音/视频/文档等)", T.kindWords, [], textFmt),
            opt("撤回标记", "撤回/删除标记", T.revokeWords, [], "文本:是/否、true/false、1/0"),
          ],
        ),
        mkTab(
          "采集状态",
          "每个群的采集进度与历史完整性,用于判断数据是否完整。",
          ["采集状态"],
          ["群JID", "已接收消息数", "采集状态", "历史完整性"],
          "群JID",
          "按群 JID 识别同一个群;重复行按整行内容指纹去重",
          [
            req("群JID", "群 JID(原始标识,仅管理员可见)", T.jidWords, T.jidNot, "文本:数字@g.us"),
            req("已接收消息数", "已接收的消息条数", ["已接收消息数"], [], numFmt),
            req("采集状态", "当前采集状态", ["采集状态"], [], textFmt),
            req("历史完整性", "历史消息是否完整", ["历史完整性"], [], textFmt),
            opt("最后消息时间", "最后一条已采集消息的时间", ["最后消息时间", "lastmessage"], [], timeFmt),
          ],
        ),
        mkTab(
          "更新日志",
          "每轮采集/整理的提交记录,用于追溯数据何时更新。",
          ["更新日志"],
          ["提交ID", "事件时间", "摘要", "轮次ID"],
          "提交ID",
          "按提交ID识别同一条日志;重复行按整行内容指纹去重",
          [
            req("提交ID", "提交记录的唯一 ID", ["提交id"], [], textFmt),
            req("事件时间", "提交事件发生的时间", ["事件时间"], [], timeFmt),
            req("摘要", "本次提交的摘要", ["摘要"], [], textFmt),
            req("轮次ID", "采集/整理轮次 ID", ["轮次id"], [], textFmt),
          ],
        ),
        mkTab(
          "工作方法",
          "整理与客服工作的方法和规则说明,作为执行手册的参考。",
          ["工作方法"],
          ["项目", "规则"],
          "项目 + 规则",
          rowDedup,
          [
            req("项目", "方法所属项目", ["项目"], [], textFmt),
            req("规则", "具体规则内容", ["规则"], [], textFmt),
          ],
        ),
        mkTab(
          "群客户一览(隐藏)",
          "群与客户、业务线及推荐处置方案的一览(隐藏工作表,为过期快照,仅供参考,不作现行事实)。",
          ["群客户一览"],
          ["群名称", "业务线", "主要客户1", "推荐处置方案"],
          "群名称(含群 JID 时以群 JID 为准)",
          rowDedup,
          [
            req("群名称", "WhatsApp 群名称", ["群名称"], ["主要客户"], textFmt),
            req("业务线", "群所属业务线", ["业务线"], [], textFmt),
            req("主要客户1", "群的主要客户", ["主要客户1"], [], textFmt),
            req("推荐处置方案", "推荐的处置方案", ["推荐处置方案"], [], textFmt),
            opt("群JID", "群 JID(原始标识,仅管理员可见)", T.jidWords, T.jidNot, "文本:数字@g.us"),
          ],
        ),
        mkTab(
          "我方公司人员",
          "我方公司员工名单(姓名、WA 名、电话、岗位),用于识别发言人是否为我方及是否有权拍板。",
          ["我方公司人员", "我方人员"],
          ["姓名", "WA名", "电话", "岗位"],
          "电话",
          "按电话识别同一员工;重复行按整行内容指纹去重",
          [
            req("姓名", "员工姓名", nameWords, nameNot, textFmt),
            req("WA名", "员工的 WhatsApp 显示名", ["wa名", "whatsapp名", "waname"], [], textFmt),
            req("电话", "员工电话(检索层脱敏)", phoneWords, phoneNot, "文本:国际区号号码"),
            req("岗位", "员工岗位/角色", roleWords, roleNot, textFmt),
            opt("拍板权限", "是否有权拍板/审批", authWords, [], "文本:是/否"),
          ],
        ),
      ];
    };
  };

  // ------------------------------------------------------------ recognition and column mapping

  func isExact(s : TabStd) : Bool { s.tab == "工作方法" };

  func isTimeField(f : Field) : Bool { f.valueFormat.startsWith(#text "时间") };

  func fieldHits(f : Field, h : Text, exact : Bool) : Bool {
    if (exact) {
      f.headerSynonyms.any(func(s : Text) : Bool = T.norm(s) == h);
    } else {
      T.has(h, f.headerSynonyms.map(T.norm)) and not T.has(h, f.excludedHeaderWords.map(T.norm));
    };
  };

  // First column (by position) for each standard field, the same first-match rule as the ingest findCol.
  func fieldColumns(s : TabStd, headersNorm : [Text]) : [?Nat] {
    let exact = isExact(s);
    s.fields.map(
      func(f : Field) : ?Nat {
        var i = 0;
        for (h in headersNorm.values()) {
          if (h != "" and fieldHits(f, h, exact)) { return ?i };
          i += 1;
        };
        null;
      }
    );
  };

  // Field index mapped to column i (first field claiming it), or null.
  func fieldOfColumn(fieldCols : [?Nat], i : Nat) : ?Nat {
    var j = 0;
    for (c in fieldCols.values()) {
      if (c == ?i) { return ?j };
      j += 1;
    };
    null;
  };

  func headerSignatureHits(s : TabStd, headersNorm : [Text]) : Bool {
    let exact = isExact(s);
    s.recognitionByHeader.all(
      func(w : Text) : Bool {
        let n = T.norm(w);
        headersNorm.any(func(h : Text) : Bool = if (exact) { h == n } else { h.contains(#text n) });
      }
    );
  };

  // Standard tab a stored tab is recognized as: by tab name first, then by header features.
  public func recognize(std : Types.ReadStandard, tabName : Text, columns : [Text]) : ?TabStd {
    let n = T.norm(tabName);
    switch (std.tabs.find(func(s : TabStd) : Bool = T.has(n, s.recognitionByName.map(T.norm)))) {
      case (?s) { return ?s };
      case null {};
    };
    let h = columns.map(T.norm);
    std.tabs.find(func(s : TabStd) : Bool = headerSignatureHits(s, h));
  };

  // Chinese meaning of each column of a stored tab, from the standard; "含义待人工确认" when not covered.
  public func fieldMeanings(tabName : Text, columns : [Text]) : [Text] {
    switch (recognize(standard(), tabName, columns)) {
      case null { columns.map(func(_ : Text) : Text = "含义待人工确认") };
      case (?s) {
        let fc = fieldColumns(s, columns.map(T.norm));
        Array.tabulate(
          columns.size(),
          func(i : Nat) : Text {
            switch (fieldOfColumn(fc, i)) {
              case (?j) { s.fields[j].meaningZh };
              case null { "含义待人工确认" };
            };
          },
        );
      };
    };
  };

  // ------------------------------------------------------------ report state

  // True when uploads finished after the cached report run started, or the report was explicitly marked.
  public func isStale(state : Types.ReadReportState, ingest : Types.IngestState) : Bool {
    if (state.stale) { return true };
    switch (state.status) {
      case (#notStarted) { true };
      case (#running) { false };
      case (#done) {
        ingest.counters.nextRawRowId != state.basedOnRawRowEnd or ingest.counters.nextSessionId != state.basedOnSessionEnd;
      };
    };
  };

  // Mark the cached report for regeneration (constant cost; called when an upload finishes).
  public func markStale(state : Types.ReadReportState) {
    state.stale := true;
  };

  public func progress(state : Types.ReadReportState, ingest : Types.IngestState) : Types.ReportProgress {
    {
      status = state.status;
      runId = state.runId;
      rowsScanned = state.rowsScanned;
      rowsTotal = switch (state.status) {
        case (#notStarted) { ingest.rawRows.size() };
        case _ { state.rawRowEnd };
      };
      startedAt = state.startedAt;
      updatedAt = state.updatedAt;
      finishedAt = state.finishedAt;
      stale = isStale(state, ingest);
    };
  };

  // Cached report plus its progress. Never scans raw rows.
  public func report(state : Types.ReadReportState, ingest : Types.IngestState) : Types.ReadReport {
    { progress = progress(state, ingest); summary = state.cachedSummary; tabs = state.cachedTabs };
  };

  func begin(state : Types.ReadReportState, ingest : Types.IngestState, now : Types.Timestamp) {
    state.status := #running;
    state.runId += 1;
    state.rawRowCursor := 0;
    state.rawRowEnd := ingest.counters.nextRawRowId;
    state.rowsScanned := 0;
    state.startedAt := ?now;
    state.updatedAt := ?now;
    state.finishedAt := null;
    state.basedOnRawRowEnd := ingest.counters.nextRawRowId;
    state.basedOnSessionEnd := ingest.counters.nextSessionId;
    state.stale := false;
    state.accum.clear();
  };

  // Per-session scan context, built once per step.
  type SessionCtx = {
    acc : Types.TabAccum;
    headers : [Text];
    cols : [Types.ColumnAccum];
    timeCol : ?Nat;
  };

  func lowerOpt(cur : ?Int, v : Int) : ?Int {
    switch (cur) { case (?c) { if (v < c) { ?v } else { cur } }; case null { ?v } };
  };

  func upperOpt(cur : ?Int, v : Int) : ?Int {
    switch (cur) { case (?c) { if (v > c) { ?v } else { cur } }; case null { ?v } };
  };

  func sessionCtx(state : Types.ReadReportState, ingest : Types.IngestState, std : Types.ReadStandard, r : Types.RawRow) : SessionCtx {
    let columns = switch (ingest.sessions.get(r.sessionId)) {
      case (?s) {
        if (s.columns.size() > 0) { s.columns } else {
          switch (ingest.tabs.get(r.tab)) { case (?t) { t.columns }; case null { [] } };
        };
      };
      case null {
        switch (ingest.tabs.get(r.tab)) { case (?t) { t.columns }; case null { [] } };
      };
    };
    let acc = switch (state.accum.get(r.tab)) {
      case (?a) { a };
      case null {
        let a : Types.TabAccum = {
          tab = r.tab;
          columns = Map.empty();
          var rows = 0;
          var timeStart = null;
          var timeEnd = null;
        };
        state.accum.add(r.tab, a);
        a;
      };
    };
    let headers = columns.map(T.trimWs);
    let cols = Array.tabulate(
      headers.size(),
      func(i : Nat) : Types.ColumnAccum {
        let key = if (headers[i] == "") { "(第" # (i + 1).toText() # "列,无表头)" } else { headers[i] };
        switch (acc.columns.get(key)) {
          case (?c) { c };
          case null {
            let c : Types.ColumnAccum = { header = key; order = i; var rowsWithColumn = 0; var nonEmpty = 0; var sample = null };
            acc.columns.add(key, c);
            c;
          };
        };
      },
    );
    let norms = columns.map(T.norm);
    let timeCol = switch (recognize(std, r.tab, columns)) {
      case (?s) {
        let fc = fieldColumns(s, norms);
        var found : ?Nat = null;
        var j = 0;
        for (f in s.fields.values()) {
          if (found == null and isTimeField(f)) { found := fc[j] };
          j += 1;
        };
        found;
      };
      case null { null };
    };
    let tc = switch (timeCol) { case (?c) { ?c }; case null { T.findCol(norms, T.timeWords, T.timeNot) } };
    { acc; headers; cols; timeCol = tc };
  };

  func isHeaderRow(cells : [Text], headers : [Text]) : Bool {
    if (headers.size() == 0 or cells.size() < headers.size()) { return false };
    var i = 0;
    for (h in headers.values()) {
      if (T.trimWs(cells[i]) != h) { return false };
      i += 1;
    };
    true;
  };

  func scanRow(ctx : SessionCtx, r : Types.RawRow) {
    if (isHeaderRow(r.cells, ctx.headers)) { return };
    ctx.acc.rows += 1;
    var i = 0;
    for (c in ctx.cols.values()) {
      c.rowsWithColumn += 1;
      if (i < r.cells.size()) {
        let v = T.trimWs(r.cells[i]);
        if (v != "") {
          c.nonEmpty += 1;
          if (c.sample == null) { c.sample := ?T.clip(T.maskSensitive(T.clip(v, 200)), 40) };
        };
      };
      i += 1;
    };
    switch (ctx.timeCol) {
      case (?tc) {
        if (tc < r.cells.size()) {
          switch (T.parseTime(r.cells[tc])) {
            case (?t) {
              ctx.acc.timeStart := lowerOpt(ctx.acc.timeStart, t);
              ctx.acc.timeEnd := upperOpt(ctx.acc.timeEnd, t);
            };
            case null {};
          };
        };
      };
      case null {};
    };
  };

  // Advance the report computation by at most `batch` stored raw rows. Starts a new run when restart is true,
  // when nothing was computed yet, or when the cached report is stale. On the last batch, builds the per-tab
  // reports from the accumulators and stored session columns and caches them with the summary.
  public func step(
    state : Types.ReadReportState,
    ingest : Types.IngestState,
    restart : Bool,
    batch : Nat,
    now : Types.Timestamp,
  ) : Types.ReadReportStepResult {
    if (restart or isStale(state, ingest)) {
      begin(state, ingest, now);
    } else if (state.status == #done) {
      return { done = true; rowsProcessed = 0; progress = progress(state, ingest) };
    };
    let std = standard();
    let ctxs = Map.empty<Nat, SessionCtx>();
    var n = 0;
    var finished = state.rawRowCursor >= state.rawRowEnd;
    if (not finished) {
      let it = ingest.rawRows.entriesFrom(state.rawRowCursor);
      var going = true;
      while (going) {
        if (n >= batch) { going := false } else {
          switch (it.next()) {
            case null {
              finished := true;
              going := false;
            };
            case (?(id, r)) {
              if (id >= state.rawRowEnd) {
                finished := true;
                going := false;
              } else {
                let ctx = switch (ctxs.get(r.sessionId)) {
                  case (?c) { c };
                  case null {
                    let c = sessionCtx(state, ingest, std, r);
                    ctxs.add(r.sessionId, c);
                    c;
                  };
                };
                scanRow(ctx, r);
                n += 1;
                state.rawRowCursor := id + 1;
              };
            };
          };
        };
      };
      if (state.rawRowCursor >= state.rawRowEnd) { finished := true };
    };
    state.rowsScanned += n;
    state.updatedAt := ?now;
    if (finished) {
      state.rawRowCursor := state.rawRowEnd;
      finalize(state, ingest, std);
      state.status := #done;
      state.finishedAt := ?now;
    };
    { done = finished; rowsProcessed = n; progress = progress(state, ingest) };
  };

  // ------------------------------------------------------------ report building

  func pct(bp : Nat) : Text {
    (bp / 100).toText() # "%";
  };

  func joinNames(xs : [Text], max : Nat) : Text {
    if (xs.size() <= max) { xs.values().join("、") } else {
      xs.sliceToArray(0, max).values().join("、") # " 等 " # xs.size().toText() # " 项";
    };
  };

  func severityRank(s : Types.IssueSeverity) : Nat {
    switch (s) { case (#high) { 0 }; case (#medium) { 1 }; case (#low) { 2 } };
  };

  func notUploaded(s : TabStd) : Types.TabReport {
    let required = s.fields.filter(func(f : Field) : Bool = f.requirement == #required).map(func(f : Field) : Text = f.name);
    let optional = s.fields.filter(func(f : Field) : Bool = f.requirement == #optional).map(func(f : Field) : Text = f.name);
    {
      tab = s.tab;
      recognizedTab = null;
      fileName = null;
      uploaded = false;
      headerRowIndex = null;
      rowCount = 0;
      timeStart = null;
      timeEnd = null;
      columns = [];
      missingRequired = required;
      missingOptional = optional;
      unrecognizedColumns = [];
      conformance = #nonConformant;
      issues = [{
        severity = #high;
        tab = s.tab;
        descriptionZh = "未上传或未识别到该页签:按名称应含「" # s.recognitionByName.values().join("/") # "」,或表头应同时包含「" # s.recognitionByHeader.values().join("」「") # "」";
      }];
    };
  };

  func tabReport(s : TabStd, stat : Types.TabStat, acc : ?Types.TabAccum, ingest : Types.IngestState) : Types.TabReport {
    // columns in first-seen order; without scanned rows fall back to the stored header
    let colAccs : [Types.ColumnAccum] = switch (acc) {
      case (?a) {
        a.columns.values().toArray().sort(func(x : Types.ColumnAccum, y : Types.ColumnAccum) : { #less; #equal; #greater } = Nat.compare(x.order, y.order));
      };
      case null {
        Array.tabulate(
          stat.columns.size(),
          func(i : Nat) : Types.ColumnAccum = { header = T.trimWs(stat.columns[i]); order = i; var rowsWithColumn = 0; var nonEmpty = 0; var sample = null },
        );
      };
    };
    let headers = colAccs.map(func(c : Types.ColumnAccum) : Text = c.header);
    let fc = fieldColumns(s, headers.map(T.norm));
    let columns = Array.tabulate(
      colAccs.size(),
      func(i : Nat) : Types.ColumnReport {
        let c = colAccs[i];
        let field = switch (fieldOfColumn(fc, i)) { case (?j) { ?s.fields[j].name }; case null { null } };
        let personal = switch (field) { case (?f) { personalFields.any(func(p : Text) : Bool = p == f) }; case null { false } };
        {
          columnIndex = i;
          originalHeader = c.header;
          mappedField = field;
          mappedLabelZh = switch (field) { case (?f) { f }; case null { "未识别" } };
          rowsWithColumn = c.rowsWithColumn;
          nonEmpty = c.nonEmpty;
          fillRateBp = if (c.rowsWithColumn == 0) { 0 } else { c.nonEmpty * 10000 / c.rowsWithColumn };
          sampleValue = switch (c.sample) {
            case (?_) { if (personal) { ?"[已脱敏]" } else { c.sample } };
            case null { null };
          };
        };
      },
    );
    let missingRequired = List.empty<Text>();
    let missingOptional = List.empty<Text>();
    let lowFill = List.empty<Text>();
    let rowCount = switch (acc) { case (?a) { a.rows }; case null { 0 } };
    var hasTimeField = false;
    var j = 0;
    for (f in s.fields.values()) {
      if (isTimeField(f)) { hasTimeField := true };
      switch (fc[j], f.requirement) {
        case (null, #required) { missingRequired.add(f.name) };
        case (null, #optional) { missingOptional.add(f.name) };
        case (?ci, #required) {
          let col = columns[ci];
          if (rowCount > 0 and col.rowsWithColumn > 0 and col.fillRateBp < 5000) {
            lowFill.add(f.name # "(" # pct(col.fillRateBp) # ")");
          };
        };
        case _ {};
      };
      j += 1;
    };
    let unrecognized = columns.filter(func(c : Types.ColumnReport) : Bool = c.mappedField == null).map(func(c : Types.ColumnReport) : Text = c.originalHeader);
    let timeStart = switch (stat.timeStart) { case (?t) { ?t }; case null { switch (acc) { case (?a) { a.timeStart }; case null { null } } } };
    let timeEnd = switch (stat.timeEnd) { case (?t) { ?t }; case null { switch (acc) { case (?a) { a.timeEnd }; case null { null } } } };
    let conformance : Types.ConformanceLevel = if (missingRequired.size() > 0) { #nonConformant } else if (missingOptional.size() > 0 or unrecognized.size() > 0) {
      #partial;
    } else { #conformant };

    let issues = List.empty<Types.ReportIssue>();
    func add(severity : Types.IssueSeverity, d : Text) { issues.add({ severity; tab = s.tab; descriptionZh = d }) };
    if (missingRequired.size() > 0) { add(#high, "缺少必填字段:" # missingRequired.values().join("、")) };
    if (stat.headerRowIndex >= 60) {
      add(#medium, "表头行位于第 " # (stat.headerRowIndex + 1).toText() # " 行,超出标准规定的前 60 行搜索范围");
    };
    if (rowCount == 0) { add(#medium, "没有数据行(或尚未生成读取统计)") };
    if (lowFill.size() > 0) { add(#medium, "必填字段填充率低于 50%:" # lowFill.values().join("、")) };
    if (hasTimeField and rowCount > 0 and timeStart == null) {
      add(#medium, "时间列无法解析为标准时间格式,无法给出时间范围");
    };
    if (s.tab == "原生消息") {
      if (ingest.agg.missingEvidence > 0) {
        add(#medium, ingest.agg.missingEvidence.toText() # " 条图片/语音/视频/文档消息正文为空,已标记「关键证据缺失」");
      };
      if (ingest.agg.revokedVersions > 0) {
        add(#low, ingest.agg.revokedVersions.toText() # " 个撤回版本,不作为现行事实");
      };
    };
    if (T.has(T.norm(s.tab), ["隐藏"])) { add(#low, "隐藏页签为过期快照,仅供参考,不作现行事实") };
    if (missingOptional.size() > 0) { add(#low, "缺少可选字段:" # missingOptional.values().join("、")) };
    if (unrecognized.size() > 0) {
      add(#low, unrecognized.size().toText() # " 列不在标准中(未识别):" # joinNames(unrecognized, 10));
    };
    {
      tab = s.tab;
      recognizedTab = ?stat.tab;
      fileName = switch (ingest.sessions.get(stat.lastSessionId)) { case (?ses) { ?ses.fileName }; case null { null } };
      uploaded = true;
      headerRowIndex = ?stat.headerRowIndex;
      rowCount;
      timeStart;
      timeEnd;
      columns;
      missingRequired = missingRequired.toArray();
      missingOptional = missingOptional.toArray();
      unrecognizedColumns = unrecognized;
      conformance;
      issues = issues.toArray();
    };
  };

  func finalize(state : Types.ReadReportState, ingest : Types.IngestState, std : Types.ReadStandard) {
    let assigned = Map.empty<Text, Types.TabStat>();
    let extra = List.empty<Types.ReportIssue>();
    for (t in ingest.tabs.values()) {
      switch (recognize(std, t.tab, t.columns)) {
        case (?s) {
          switch (assigned.get(s.tab)) {
            case null { assigned.add(s.tab, t) };
            case (?first) {
              extra.add({ severity = #medium; tab = t.tab; descriptionZh = "该页签也被识别为「" # s.tab # "」,报告只采用「" # first.tab # "」" });
            };
          };
        };
        case null {
          extra.add({ severity = #medium; tab = t.tab; descriptionZh = "该页签不在标准 13 个页签内,名称与表头都无法识别,未纳入检查" });
        };
      };
    };
    let tabs = std.tabs.map(
      func(s : TabStd) : Types.TabReport {
        switch (assigned.get(s.tab)) {
          case (?stat) { tabReport(s, stat, state.accum.get(stat.tab), ingest) };
          case null { notUploaded(s) };
        };
      }
    );
    let all = List.empty<Types.ReportIssue>();
    for (t in tabs.values()) { for (i in t.issues.values()) { all.add(i) } };
    for (i in extra.values()) { all.add(i) };
    let sorted = List.empty<Types.ReportIssue>();
    for (rank in [0, 1, 2].values()) {
      for (i in all.values()) { if (severityRank(i.severity) == rank) { sorted.add(i) } };
    };
    var conformant = 0;
    var partial = 0;
    var nonConformant = 0;
    var uploaded = 0;
    for (t in tabs.values()) {
      if (t.uploaded) { uploaded += 1 };
      switch (t.conformance) {
        case (#conformant) { conformant += 1 };
        case (#partial) { partial += 1 };
        case (#nonConformant) { nonConformant += 1 };
      };
    };
    state.cachedTabs := tabs;
    state.cachedSummary := ?{
      standardVersion = std.version;
      tabsExpected = std.tabs.size();
      tabsUploaded = uploaded;
      conformantCount = conformant;
      partialCount = partial;
      nonConformantCount = nonConformant;
      issues = sorted.toArray();
    };
    state.accum.clear();
  };
};
