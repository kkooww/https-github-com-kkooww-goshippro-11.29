import Int "mo:core/Int";
import List "mo:core/List";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Text "mo:core/Text";
import Types "../types/common";
import T "ingest-text";
import Ingest "ingest";
import Knowledge "knowledge";
import Plugin "plugin";

// Automatic post-upload pipeline: pure, bounded batch steps over existing imported data.
// Every step touches at most one bounded batch selected by cursors, so nothing scans all messages at once.
module {
  // Reserved keys in groupMessages; they sort before every real group JID.
  let dirKey : Text = "\u{1}dir";
  let namePrefix : Text = "\u{1}name|";
  let realStart : Text = "\u{2}";
  let phaseDir : Text = "\u{1}scan-dir";
  let phaseMsg : Text = "\u{1}scan-msg";

  let autoTag = "自动生成";
  let missingTag = "关键证据缺失";
  let escalateTag = "必须转人工";
  let speakerTag = "发言人待核实";
  let generalScope = "通用";

  let hourNs : Int = 3_600_000_000_000;
  let dayNs : Int = 86_400_000_000_000;
  let optionTtlNs : Int = 7_776_000_000_000_000; // 90 days

  let rawBatch : Nat = 6000;
  let msgBatch : Nat = 5000;
  let splitBudget : Nat = 4000;
  let caseBatch : Nat = 30;
  let ruleBatch : Nat = 800;
  let optionBatch : Nat = 200;
  let mappingBatch : Nat = 150;
  let maxEvidenceCases : Nat = 50;

  public type Ctx = {
    ingest : Types.IngestState;
    knowledge : Types.KnowledgeState;
    ops : Types.OpsState;
    plugin : Types.PluginState;
    replies : Types.ReplyState;
    pluginSync : Types.PluginSyncState;
    pipeline : Types.PipelineState;
    caller : Principal;
    now : Int;
  };

  // ---------------------------------------------------------------- topics

  type TopicDef = { name : Text; words : [Text]; escalate : Bool; zh : Text; en : Text };

  let topics : [TopicDef] = [
    { name = "报价/价格"; words = ["报价", "报个价", "多少钱", "价格", "单价", "price", "quote", "quotation", "how much", "discount", "折扣", "优惠"]; escalate = true; zh = ""; en = "" },
    { name = "退款"; words = ["退款", "退钱", "refund", "money back"]; escalate = true; zh = ""; en = "" },
    { name = "赔偿/补偿"; words = ["赔偿", "补偿", "索赔", "赔钱", "compensat", "reimburse"]; escalate = true; zh = ""; en = "" },
    { name = "账单争议"; words = ["账单", "对账", "多收", "重复扣", "overcharg", "charged twice", "billing", "invoice"]; escalate = true; zh = ""; en = "" },
    { name = "付款/账期/信用"; words = ["付款", "支付", "账期", "信用", "月结", "欠款", "余额", "充值", "payment", "credit", "balance", "paid"]; escalate = true; zh = ""; en = "" },
    { name = "取消/拦截订单"; words = ["取消", "拦截", "截停", "撤单", "cancel", "intercept", "stop the shipment", "hold the parcel"]; escalate = true; zh = ""; en = "" },
    { name = "重大投诉"; words = ["投诉", "举报", "律师", "起诉", "媒体曝光", "complain", "lawyer", "legal action", "unacceptable"]; escalate = true; zh = ""; en = "" },
    { name = "库存/到货承诺"; words = ["库存", "有货", "现货", "几号到", "什么时候到", "多久到", "到货", "送达", "in stock", "stock", "when will it arrive", "delivery date"]; escalate = true; zh = ""; en = "" },
    { name = "政策例外"; words = ["特批", "例外", "破例", "特殊处理", "免除", "exception", "special approval", "waive"]; escalate = true; zh = ""; en = "" },
    { name = "隐私风险"; words = ["身份证", "密码", "隐私", "其他客户", "别的客户", "手机号", "电话号码", "phone number", "password", "privacy", "other customer"]; escalate = true; zh = ""; en = "" },
    {
      name = "物流/发货进度";
      words = ["物流", "快递", "发货", "单号", "运单", "追踪", "派送", "签收", "tracking", "shipment", "shipping", "parcel", "courier", "delivered", "dispatch"];
      escalate = false;
      zh = "您好,已收到您关于物流进度的询问,我们正在核实这票货件的最新状态,确认后第一时间回复您。";
      en = "Hi, thanks for your message about the shipment status. We are checking the latest tracking update and will get back to you as soon as it is confirmed.";
    },
    {
      name = "下单/订单处理";
      words = ["下单", "订单", "订货", "改单", "修改订单", "order", "purchase", "po "];
      escalate = false;
      zh = "您好,已收到您的订单相关信息,我们正在核对订单内容,核对完成后马上与您确认。";
      en = "Hi, we have received your order details. We are reviewing them now and will confirm with you once the check is complete.";
    },
    {
      name = "产品/规格咨询";
      words = ["规格", "型号", "尺寸", "材质", "参数", "样品", "产品", "spec", "model", "size", "material", "sample", "product"];
      escalate = false;
      zh = "您好,感谢您的咨询,我们正在确认相关产品信息,确认后详细回复您。";
      en = "Hi, thanks for your question. We are confirming the product details and will reply to you with the full information shortly.";
    },
    {
      name = "资料/文件提供";
      words = ["文件", "资料", "证书", "报关", "清关", "单据", "document", "certificate", "customs", "paperwork", "file"];
      escalate = false;
      zh = "您好,已收到,我们正在准备相关资料,整理好后发给您。";
      en = "Hi, noted. We are preparing the documents and will send them over once they are ready.";
    },
    {
      name = "售后/质量问题";
      words = ["质量", "破损", "坏了", "少件", "漏发", "错发", "售后", "damaged", "broken", "missing item", "wrong item", "defect", "quality"];
      escalate = false;
      zh = "您好,非常抱歉给您带来不便,已收到您反馈的问题,我们正在核实具体情况,核实后尽快给您答复。";
      en = "Hi, we are sorry for the trouble. We have received your report and are looking into it; we will get back to you as soon as we have checked the details.";
    },
  ];

  let generalTopic : TopicDef = {
    name = "一般咨询";
    words = [];
    escalate = false;
    zh = "您好,已收到您的消息,我们正在跟进处理,稍后回复您。";
    en = "Hi, thanks for your message. We are following up on it and will get back to you shortly.";
  };

  func classify(text : Text) : TopicDef {
    let lower = text.toLower();
    for (t in topics.values()) {
      if (t.words.any(func(w : Text) : Bool = lower.contains(#text w))) { return t };
    };
    generalTopic;
  };

  func topicByName(name : Text) : TopicDef {
    for (t in topics.values()) { if (t.name == name) { return t } };
    generalTopic;
  };

  func isZh(lang : Text) : Bool { lang.toLower().startsWith(#text "zh") };

  func hasTag(tags : [Text], tag : Text) : Bool { tags.any(func(x : Text) : Bool = x == tag) };

  func isAuto(cs : Types.Case) : Bool { hasTag(cs.tags, autoTag) };

  func scaled(n : Nat, shrink : Nat) : Nat {
    let v = n / (if (shrink == 0) { 1 } else { shrink });
    if (v == 0) { 1 } else { v };
  };

  public func pow2(n : Nat) : Nat {
    var r = 1;
    var i = 0;
    while (i < n) { r *= 2; i += 1 };
    r;
  };

  func appendId(m : Map.Map<Text, List.List<Nat>>, key : Text, id : Nat) {
    switch (m.get(key)) {
      case (?l) { l.add(id) };
      case null { m.add(key, List.singleton<Nat>(id)) };
    };
  };

  func resetCounter(c : Types.StageCounter) {
    c.processed := 0;
    c.remaining := 0;
    c.generated := 0;
    c.finished := false;
  };

  func sub(a : Nat, b : Nat) : Nat { if (a > b) { a - b } else { 0 } };

  // ---------------------------------------------------------------- run control

  public func stageName(s : Types.PipelineStage) : Text {
    switch (s) {
      case (#eventSplit) { "事件拆分" };
      case (#cases) { "案例生成" };
      case (#rulesTemplates) { "规则与模板" };
      case (#replyOptions) { "回复选项" };
      case (#groupMapping) { "群映射" };
      case (#packRefresh) { "知识包刷新" };
      case (#done) { "已完成" };
    };
  };

  // Starts a run over all imported data. Dedup state (processedEvents, caseByEvent, ruleByTopic,
  // templateByRule, optionsByCase) is kept, so nothing already generated is generated again.
  public func beginRun(p : Types.PipelineState, ingest : Types.IngestState, now : Int) {
    p.runId += 1;
    p.stage := #eventSplit;
    p.startedAt := ?now;
    p.updatedAt := ?now;
    p.finishedAt := null;
    p.cursors.messageCursor := 0;
    p.cursors.messageEnd := ingest.counters.nextRawRowId;
    p.cursors.groupCursor := ?phaseDir;
    p.cursors.caseCursor := 0;
    p.cursors.optionCursor := 0;
    p.cursors.mappingCursor := null;
    resetCounter(p.counters.eventSplit);
    resetCounter(p.counters.cases);
    resetCounter(p.counters.rulesTemplates);
    resetCounter(p.counters.replyOptions);
    resetCounter(p.counters.groupMapping);
    resetCounter(p.counters.packRefresh);
    p.groupMessages.clear();
    p.pendingEvents.clear();
  };

  func hasNewData(p : Types.PipelineState, ingest : Types.IngestState) : Bool {
    if (ingest.counters.nextMessageId != p.cursors.messageEnd) { return true };
    let started = switch (p.startedAt) { case (?s) { s }; case null { 0 } };
    for ((_, s) in ingest.sessions.reverseEntries()) {
      switch (s.finishedAt) {
        case (?f) { return f > started };
        case null {};
      };
    };
    false;
  };

  // Makes sure a run is active: the first call starts one, and a finished run restarts automatically
  // when uploads arrived after it started. Returns false when everything is already up to date.
  public func ensureRun(p : Types.PipelineState, ingest : Types.IngestState, now : Int) : Bool {
    if (p.startedAt == null) { beginRun(p, ingest, now); return true };
    if (p.stage == #done) {
      if (hasNewData(p, ingest)) { beginRun(p, ingest, now); return true };
      return false;
    };
    true;
  };

  public func cursorText(p : Types.PipelineState) : Text {
    switch (p.stage) {
      case (#eventSplit) {
        if (p.cursors.groupCursor == ?phaseDir) { "读取资料表行 " # p.cursors.messageCursor.toText() } else if (p.cursors.groupCursor == ?phaseMsg) {
          "读取消息 " # p.cursors.messageCursor.toText();
        } else {
          switch (p.groupMessages.entriesFrom(realStart).next()) {
            case (?(jid, _)) { "拆分群 " # T.groupRef(jid) };
            case null { "拆分完成" };
          };
        };
      };
      case (#cases) {
        switch (p.pendingEvents.entries().next()) {
          case (?(_, ev)) { "事件 " # T.groupRef(ev.groupJid) # "@" # ev.startAt.toText() };
          case null { "案例生成完成" };
        };
      };
      case (#rulesTemplates) { "案例 " # p.cursors.caseCursor.toText() };
      case (#replyOptions) { "案例 " # p.cursors.optionCursor.toText() };
      case (#groupMapping) {
        switch (p.cursors.mappingCursor) {
          case (?k) { "群 " # T.groupRef(k) };
          case null { "开始" };
        };
      };
      case (#packRefresh) { "知识包" };
      case (#done) { "完成" };
    };
  };

  // Skips the unit at the current cursor after repeated failures, so one bad item cannot block the run.
  public func skipCurrent(p : Types.PipelineState, ingest : Types.IngestState) : Text {
    let where = cursorText(p);
    switch (p.stage) {
      case (#eventSplit) {
        if (p.cursors.groupCursor == ?phaseDir or p.cursors.groupCursor == ?phaseMsg) {
          p.cursors.messageCursor += 1;
        } else {
          switch (p.groupMessages.entriesFrom(realStart).next()) {
            case (?(jid, _)) { p.groupMessages.remove(jid) };
            case null {};
          };
        };
      };
      case (#cases) {
        switch (p.pendingEvents.entries().next()) {
          case (?(key, _)) { p.pendingEvents.remove(key); p.processedEvents.add(key) };
          case null {};
        };
      };
      case (#rulesTemplates) { p.cursors.caseCursor += 1 };
      case (#replyOptions) { p.cursors.optionCursor += 1 };
      case (#groupMapping) {
        let it = switch (p.cursors.mappingCursor) {
          case (?k) { ingest.groups.entriesFrom(k) };
          case null { ingest.groups.entries() };
        };
        label find for ((jid, _) in it) {
          if (?jid != p.cursors.mappingCursor) { p.cursors.mappingCursor := ?jid; break find };
        };
      };
      case (#packRefresh) { p.stage := #done };
      case (#done) {};
    };
    "「" # stageName(p.stage) # "」阶段的 " # where # " 连续多次处理失败,已跳过该项并继续后续处理";
  };

  // ---------------------------------------------------------------- status

  public func status(p : Types.PipelineState, sync : Types.PluginSyncState, now : Int) : Types.PipelineStatus {
    func view(stage : Types.PipelineStage, c : Types.StageCounter) : Types.StageView {
      { stage; processed = c.processed; remaining = c.remaining; generated = c.generated; finished = c.finished };
    };
    // A batch marked as started but never cleared was aborted by the platform (instruction or memory limit).
    let err : ?Text = switch (p.lastError, p.failedBatch) {
      case (?e, _) { ?e };
      case (null, ?f) { if (now - f.at > 120_000_000_000) { ?f.reasonZh } else { null } };
      case (null, null) { null };
    };
    {
      runId = p.runId;
      stage = p.stage;
      done = p.stage == #done;
      startedAt = p.startedAt;
      updatedAt = p.updatedAt;
      finishedAt = p.finishedAt;
      stages = [
        view(#eventSplit, p.counters.eventSplit),
        view(#cases, p.counters.cases),
        view(#rulesTemplates, p.counters.rulesTemplates),
        view(#replyOptions, p.counters.replyOptions),
        view(#groupMapping, p.counters.groupMapping),
        view(#packRefresh, p.counters.packRefresh),
      ];
      totals = {
        events = p.processedEvents.size() + p.pendingEvents.size();
        cases = p.caseByEvent.size();
        rules = p.autoRules.size();
        templates = p.autoTemplates.size();
        replyOptions = p.totals.replyOptions;
        groupMappings = p.totals.groupMappings;
        packVersion = sync.packVersion;
      };
      processedEventCount = p.processedEvents.size();
      lastError = err;
      failedBatch = p.failedBatch;
    };
  };

  func syncTotals(p : Types.PipelineState) {
    p.totals.events := p.processedEvents.size() + p.pendingEvents.size();
    p.totals.cases := p.caseByEvent.size();
    p.totals.rules := p.autoRules.size();
    p.totals.templates := p.autoTemplates.size();
  };

  // ---------------------------------------------------------------- step

  // Processes one bounded batch of the current stage. shrink >= 1 divides the batch size (used after failures).
  public func step(c : Ctx, shrink : Nat) : Nat {
    let p = c.pipeline;
    p.updatedAt := ?c.now;
    let n = switch (p.stage) {
      case (#eventSplit) {
        if (p.cursors.groupCursor == ?phaseDir) { scanDir(c, shrink) } else if (p.cursors.groupCursor == ?phaseMsg) {
          scanMsg(c, shrink);
        } else { splitGroups(c, shrink) };
      };
      case (#cases) { casesStep(c, shrink) };
      case (#rulesTemplates) { rulesStep(c, shrink) };
      case (#replyOptions) { optionsStep(c, shrink) };
      case (#groupMapping) { mappingStep(c, shrink) };
      case (#packRefresh) {
        Plugin.touchPack(c.pluginSync, c.now);
        let cnt = p.counters.packRefresh;
        cnt.processed := 1;
        cnt.generated := 1;
        cnt.remaining := 0;
        cnt.finished := true;
        p.stage := #done;
        p.finishedAt := ?c.now;
        1;
      };
      case (#done) { 0 };
    };
    syncTotals(p);
    n;
  };

  // eventSplit pass 0: remember directory rows (staff / members / ledger) and group-name rows by id.
  func scanDir(c : Ctx, shrink : Nat) : Nat {
    let p = c.pipeline;
    let ingest = c.ingest;
    let dirTabs = Ingest.directoryTabs(ingest);
    let nameSpecs = Ingest.groupNameSpecs(ingest);
    let limit = scaled(rawBatch, shrink);
    var n = 0;
    var finished = true;
    if (dirTabs.size() > 0 or nameSpecs.size() > 0) {
      label scan for ((id, r) in ingest.rawRows.entriesFrom(p.cursors.messageCursor)) {
        if (id >= p.cursors.messageEnd) { break scan };
        if (n >= limit) { finished := false; break scan };
        if (dirTabs.containsKey(r.tab)) { appendId(p.groupMessages, dirKey, id) };
        switch (nameSpecs.get(r.tab)) {
          case (?s) {
            let jid = Ingest.cellOf(r.cells, s.jidCol);
            if (jid != "" and Ingest.cellOf(r.cells, s.nameCol) != "") {
              let k = namePrefix # jid;
              if (not p.groupMessages.containsKey(k)) { p.groupMessages.add(k, List.singleton<Nat>(id)) };
            };
          };
          case null {};
        };
        n += 1;
        p.cursors.messageCursor := id + 1;
      };
    };
    let cnt = p.counters.eventSplit;
    if (finished) {
      p.cursors.groupCursor := ?phaseMsg;
      p.cursors.messageCursor := 0;
      p.cursors.messageEnd := ingest.counters.nextMessageId;
      cnt.remaining := ingest.counters.nextMessageId;
    } else {
      cnt.remaining := sub(p.cursors.messageEnd, p.cursors.messageCursor);
    };
    n;
  };

  // eventSplit pass 1: bucket current, non-recalled messages by group.
  func scanMsg(c : Ctx, shrink : Nat) : Nat {
    let p = c.pipeline;
    let limit = scaled(msgBatch, shrink);
    var n = 0;
    var finished = true;
    label scan for ((id, m) in c.ingest.messages.entriesFrom(p.cursors.messageCursor)) {
      if (id >= p.cursors.messageEnd) { break scan };
      if (n >= limit) { finished := false; break scan };
      if (m.isCurrent and not m.isRevoked and m.sentAt != null and m.groupJid != "") {
        appendId(p.groupMessages, m.groupJid, id);
      };
      n += 1;
      p.cursors.messageCursor := id + 1;
    };
    let cnt = p.counters.eventSplit;
    if (finished) {
      p.cursors.groupCursor := null;
      cnt.remaining := c.ingest.groups.size();
    } else {
      cnt.remaining := sub(p.cursors.messageEnd, p.cursors.messageCursor);
    };
    n;
  };

  // eventSplit pass 2: split whole groups (bounded by a message budget) into events.
  func splitGroups(c : Ctx, shrink : Nat) : Nat {
    let p = c.pipeline;
    let cnt = p.counters.eventSplit;
    let budget = scaled(splitBudget, shrink);
    let cache = Map.empty<Text, ?Nat>();
    var used = 0;
    var groups = 0;
    label work loop {
      switch (p.groupMessages.entriesFrom(realStart).next()) {
        case null {
          p.stage := #cases;
          cnt.finished := true;
          cnt.remaining := 0;
          c.pipeline.counters.cases.remaining := p.pendingEvents.size();
          break work;
        };
        case (?(jid, ids)) {
          if (groups > 0 and used + ids.size() > budget) { break work };
          splitOne(c, jid, ids, cache);
          p.groupMessages.remove(jid);
          p.cursors.groupCursor := ?jid;
          used += ids.size();
          groups += 1;
        };
      };
    };
    cnt.processed += groups;
    if (not cnt.finished) { cnt.remaining := sub(c.ingest.groups.size(), cnt.processed) };
    groups;
  };

  func splitOne(c : Ctx, jid : Text, ids : List.List<Nat>, cache : Map.Map<Text, ?Nat>) {
    let p = c.pipeline;
    let timed = List.empty<Ingest.GM>();
    for (id in ids.values()) {
      switch (c.ingest.messages.get(id)) {
        case (?m) {
          if (m.isCurrent and not m.isRevoked) {
            switch (m.sentAt) {
              case (?ts) { timed.add({ m; ts; quoted = Ingest.quotedOf(c.ingest, m, cache) }) };
              case null {};
            };
          };
        };
        case null {};
      };
    };
    if (timed.size() == 0) { return };
    let sorted = timed.toArray().sort(func(a : Ingest.GM, b : Ingest.GM) : { #less; #equal; #greater } = Int.compare(a.ts, b.ts));
    let groupLast = sorted[sorted.size() - 1].ts;
    let overlapNs : Int = Types.defaultOverlapHours.toInt() * hourNs;
    for (ev in Ingest.splitEvents(sorted).values()) {
      if (ev.size() > 0) {
        let first = ev[0];
        let key = jid # "|" # first.m.nativeMessageId;
        let endAt = ev[ev.size() - 1].ts;
        let event : Types.PipelineEvent = {
          key;
          groupJid = jid;
          messageIds = ev.map(func(g : Ingest.GM) : Nat = g.m.id);
          startAt = first.ts;
          endAt;
        };
        if (not p.processedEvents.contains(key)) {
          if (not p.pendingEvents.containsKey(key)) { p.counters.eventSplit.generated += 1 };
          p.pendingEvents.add(key, event);
        } else if (endAt >= groupLast - overlapNs) {
          // 48-hour overlap window: an already processed event that grew since its case was built is refreshed.
          switch (p.caseByEvent.get(key)) {
            case (?cid) {
              switch (c.knowledge.cases.get(cid)) {
                case (?cs) { if (cs.endTime != ?endAt) { p.pendingEvents.add(key, event) } };
                case null {};
              };
            };
            case null {};
          };
        };
      };
    };
  };

  // ---------------------------------------------------------------- cases

  type Dir = { dir : Ingest.Directory; idx : Ingest.DirIndex };

  func loadDir(c : Ctx) : Dir {
    let ids = switch (c.pipeline.groupMessages.get(dirKey)) {
      case (?l) { l.toArray() };
      case null { [] };
    };
    let dir = Ingest.directoryFromRows(c.ingest, ids);
    { dir; idx = Ingest.indexDirectory(dir) };
  };

  func casesStep(c : Ctx, shrink : Nat) : Nat {
    let p = c.pipeline;
    let cnt = p.counters.cases;
    let limit = scaled(caseBatch, shrink);
    var n = 0;
    if (p.pendingEvents.size() > 0) {
      let ds = loadDir(c);
      label work loop {
        if (n >= limit) { break work };
        switch (p.pendingEvents.entries().next()) {
          case null { break work };
          case (?(key, ev)) {
            buildCase(c, ds, ev);
            p.pendingEvents.remove(key);
            p.processedEvents.add(key);
            n += 1;
          };
        };
      };
    };
    cnt.processed += n;
    cnt.remaining := p.pendingEvents.size();
    if (p.pendingEvents.size() == 0) {
      cnt.finished := true;
      p.stage := #rulesTemplates;
    };
    n;
  };

  func buildCase(c : Ctx, ds : Dir, ev : Types.PipelineEvent) {
    let p = c.pipeline;
    let knowledge = c.knowledge;
    let msgs = List.empty<Ingest.GM>();
    for (id in ev.messageIds.values()) {
      switch (c.ingest.messages.get(id)) {
        case (?m) {
          // recalled or superseded messages are never used as current facts
          if (m.isCurrent and not m.isRevoked) {
            switch (m.sentAt) {
              case (?ts) { msgs.add({ m; ts; quoted = null }) };
              case null {};
            };
          };
        };
        case null {};
      };
    };
    if (msgs.size() == 0) { return };
    let arr = msgs.toArray();
    let jid = ev.groupJid;
    let ref = T.groupRef(jid);
    let ledger = Ingest.ledgerIndexed(ds.idx, jid);
    let draft = Ingest.buildDraft(c.ingest, ds.dir, ?ds.idx, jid, ref, arr, ledger);
    let base = draft.input;
    let topic = classify(base.customerIntent # " " # base.knownFacts.values().join(" "));
    let missing = arr.any(func(g : Ingest.GM) : Bool = g.m.missingKeyEvidence);
    let speakerUnknown = draft.unverifiedSenders > 0;
    let tags = List.fromArray([autoTag, topic.name]);
    if (missing) { tags.add(missingTag) };
    if (topic.escalate) { tags.add(escalateTag) };
    if (ledger == null) { tags.add("客户未匹配") };
    if (speakerUnknown) { tags.add(speakerTag) };
    let facts = if (missing) {
      base.knownFacts.concat([missingTag # ":部分消息为媒体或缺少正文,无法核实"]);
    } else { base.knownFacts };
    let input : Types.CaseInput = {
      base with
      topic = topic.name;
      tags = tags.toArray();
      knownFacts = facts;
      status = if (missing) { #unverified } else { base.status };
      risk = if (topic.escalate) { #high } else { base.risk };
    };
    let flags = Knowledge.scanTexts(Knowledge.caseTexts(input));
    // Clean automatic cases are usable by the plan center right away; privacy-flagged ones never are.
    let reviewState : Types.ReviewState = if (flags.size() == 0 and Knowledge.validateCase(input) == null) {
      #approved;
    } else { #draft };
    switch (p.caseByEvent.get(ev.key)) {
      case (?cid) {
        switch (knowledge.cases.get(cid)) {
          case (?old) {
            if (old.reviewState == #rejected or old.reviewState == #sentBack) { return };
            knowledge.cases.add(
              cid,
              {
                input with
                id = cid;
                reviewState;
                privacyFlags = flags;
                createdBy = old.createdBy;
                createdAt = old.createdAt;
                updatedAt = c.now;
              },
            );
            Knowledge.recordRevision(c.ops, #caseItem, cid, #updated, c.caller, "自动流水线:48 小时重叠窗口内有新消息,已更新案例时间线");
            return;
          };
          case null {};
        };
      };
      case null {};
    };
    let id = knowledge.counters.nextCaseId;
    knowledge.counters.nextCaseId += 1;
    knowledge.cases.add(
      id,
      {
        input with
        id = id;
        reviewState;
        privacyFlags = flags;
        createdBy = c.caller;
        createdAt = c.now;
        updatedAt = c.now;
      },
    );
    p.caseByEvent.add(ev.key, id);
    p.counters.cases.generated += 1;
    let note = if (flags.size() > 0) { "(含隐私标记,不进入方案中心)" } else { "" };
    Knowledge.recordRevision(c.ops, #caseItem, id, #created, c.caller, "自动流水线根据上传的聊天记录生成案例" # note);
  };

  // ---------------------------------------------------------------- rules + templates

  func rulesStep(c : Ctx, shrink : Nat) : Nat {
    let p = c.pipeline;
    let cnt = p.counters.rulesTemplates;
    let limit = scaled(ruleBatch, shrink);
    var n = 0;
    var finished = true;
    label scan for ((id, cs) in c.knowledge.cases.entriesFrom(p.cursors.caseCursor)) {
      if (n >= limit) { finished := false; break scan };
      if (isAuto(cs) and cs.reviewState == #approved and cs.privacyFlags.size() == 0) { foldCase(c, cs) };
      n += 1;
      p.cursors.caseCursor := id + 1;
    };
    cnt.processed += n;
    cnt.remaining := sub(c.knowledge.counters.nextCaseId, p.cursors.caseCursor);
    if (finished) {
      cnt.finished := true;
      cnt.remaining := 0;
      p.stage := #replyOptions;
    };
    n;
  };

  func foldCase(c : Ctx, cs : Types.Case) {
    let p = c.pipeline;
    let k = c.knowledge;
    let topic = topicByName(cs.topic);
    let key = cs.topic # "|" # generalScope;
    switch (p.ruleByTopic.get(key)) {
      case (?rid) {
        switch (k.rules.get(rid)) {
          case (?r) {
            if (not r.evidenceCaseIds.any(func(x : Nat) : Bool = x == cs.id) and r.evidenceCaseIds.size() < maxEvidenceCases) {
              k.rules.add(rid, { r with evidenceCaseIds = r.evidenceCaseIds.concat([cs.id]) });
            };
            ensureTemplate(c, rid, topic, cs.language);
            return;
          };
          case null {};
        };
      };
      case null {};
    };
    let rid = k.counters.nextRuleId;
    k.counters.nextRuleId += 1;
    let branches : [Types.RuleBranch] = if (topic.escalate) {
      [{ condition = "命中必须转人工话题「" # topic.name # "」"; action = "不给出任何承诺性答复,转有权拍板的人员处理" }];
    } else {
      [
        { condition = "依据充足且发言人已核实"; action = "按关联模板答复客户" },
        { condition = "关键证据缺失或发言人待核实"; action = "先请客户补充信息,不编造事实" },
      ];
    };
    let rule : Types.Rule = {
      id = rid;
      topic = cs.topic;
      customerScope = generalScope;
      trigger = "客户消息涉及「" # cs.topic # "」(按中英文关键词自动识别)";
      requiredChecks = ["确认发言人是客户方", "核对群内上下文与相关订单", "检查是否缺少关键证据"];
      branches;
      missingInfoHandling = "依据不足时请客户补充或转人工确认,不编造事实";
      allowedWording = if (topic.escalate) { [] } else { ["已收到", "正在核实", "稍后回复"] };
      forbiddenWording = ["保证", "一定", "承诺", "guarantee", "promise"];
      escalationTarget = if (topic.escalate) { ?"有权拍板人" } else { null };
      evidenceCaseIds = [cs.id];
      approver = null;
      version = 1;
      effectiveDate = ?c.now;
      reviewDate = ?(c.now + 30 * dayNs);
      expiryDate = null;
      status = #approved;
    };
    let ruleFlags = Knowledge.scanTexts(Knowledge.ruleTexts(rule));
    k.rules.add(rid, if (ruleFlags.size() == 0) { rule } else { { rule with status = #draft } });
    p.ruleByTopic.add(key, rid);
    p.autoRules.add(rid);
    c.pipeline.counters.rulesTemplates.generated += 1;
    Knowledge.recordRevision(c.ops, #rule, rid, #created, c.caller, "自动流水线根据案例归纳规则(立即生效)");
    ensureTemplate(c, rid, topic, cs.language);
  };

  func ensureTemplate(c : Ctx, rid : Nat, topic : TopicDef, language : Text) {
    let p = c.pipeline;
    let k = c.knowledge;
    switch (p.templateByRule.get(rid)) {
      case (?tid) { if (k.templates.containsKey(tid)) { return } };
      case null {};
    };
    let zh = isZh(language);
    let lang = if (zh) { "zh" } else { "en" };
    let body = if (topic.escalate) {
      "[必须转人工] 话题「" # topic.name # "」不提供可直接发送的回复,请转有权拍板的人员处理。";
    } else if (zh) { topic.zh } else { topic.en };
    let fallback = if (zh) { generalTopic.zh } else { generalTopic.en };
    let tid = k.counters.nextTemplateId;
    k.counters.nextTemplateId += 1;
    let tpl : Types.Template = {
      id = tid;
      ruleId = rid;
      language = lang;
      channel = "WhatsApp";
      applicableStatus = null;
      requiredVariables = [];
      draftBody = body;
      fallback;
      forbiddenCommitments = ["不承诺时效", "不承诺价格", "不承诺赔偿或退款"];
      sample = body;
      version = 1;
      status = #approved;
    };
    let flags = Knowledge.scanTexts(Knowledge.templateTexts(tpl));
    k.templates.add(tid, if (flags.size() == 0) { tpl } else { { tpl with status = #draft } });
    p.templateByRule.add(rid, tid);
    p.autoTemplates.add(tid);
    p.counters.rulesTemplates.generated += 1;
    Knowledge.recordRevision(c.ops, #template, tid, #created, c.caller, "自动流水线生成关联回复模板(立即生效)");
  };

  // ---------------------------------------------------------------- reply options

  func optionsStep(c : Ctx, shrink : Nat) : Nat {
    let p = c.pipeline;
    let cnt = p.counters.replyOptions;
    let limit = scaled(optionBatch, shrink);
    var n = 0;
    var finished = true;
    label scan for ((id, cs) in c.knowledge.cases.entriesFrom(p.cursors.optionCursor)) {
      if (n >= limit) { finished := false; break scan };
      if (isAuto(cs) and cs.reviewState != #rejected and not p.optionsByCase.containsKey(id)) { genOptions(c, cs) };
      n += 1;
      p.cursors.optionCursor := id + 1;
    };
    cnt.processed += n;
    cnt.remaining := sub(c.knowledge.counters.nextCaseId, p.cursors.optionCursor);
    if (finished) {
      cnt.finished := true;
      cnt.remaining := 0;
      p.stage := #groupMapping;
    };
    n;
  };

  func genOptions(c : Ctx, cs : Types.Case) {
    let p = c.pipeline;
    let topic = topicByName(cs.topic);
    let ruleId = p.ruleByTopic.get(cs.topic # "|" # generalScope);
    let templateId = switch (ruleId) { case (?r) { p.templateByRule.get(r) }; case null { null } };
    let ref = if (cs.evidence.size() > 0) { cs.evidence[0].groupRef } else { cs.customerScope };
    let missing = hasTag(cs.tags, missingTag);
    let speakerUnknown = hasTag(cs.tags, speakerTag);
    let flagged = cs.privacyFlags.size() > 0;
    let reasons = List.empty<Text>();
    if (missing) { reasons.add(missingTag) };
    if (speakerUnknown) { reasons.add("发言人身份未核实") };
    if (flagged) { reasons.add("含隐私标记") };
    let unverified = reasons.size() > 0;
    let reasonText = reasons.values().join("、");
    let zh = isZh(cs.language);
    let lang = if (zh) { "zh" } else { "en" };
    let evidence = if (cs.evidence.size() > 5) { cs.evidence.sliceToArray(0, 5) } else { cs.evidence };
    let ruleNote = switch (ruleId) { case (?r) { ";规则 #" # r.toText() }; case null { "" } };
    let tplNote = switch (templateId) { case (?t) { ";模板 #" # t.toText() }; case null { "" } };
    let basis = "来源:自动案例 #" # cs.id.toText() # "(" # cs.topic # ")" # ruleNote # tplNote # ";证据 " # evidence.size().toText() # " 条";
    let caution = if (unverified) { " 注意:" # reasonText # ",已标记为未核实,需人工确认后再使用。" } else { "" };
    let drafts = List.empty<(Text, Text, Text)>();
    if (topic.escalate) {
      drafts.add((escalateTag, "", "命中必须转人工话题「" # topic.name # "」:不生成可发送的回复文本,请转有权拍板的人员处理。"));
    } else {
      drafts.add((
        topic.name # " · 标准答复",
        if (zh) { topic.zh } else { topic.en },
        "参照同类案例中我方的处理方式,先确认情况再答复,不承诺时效、价格或结果。" # caution,
      ));
      if (topic.name != generalTopic.name) {
        drafts.add((
          "确认收到",
          if (zh) { generalTopic.zh } else { generalTopic.en },
          "客户需要及时得到回应;先确认收到并说明正在跟进,不涉及任何承诺。" # caution,
        ));
      };
      if (unverified) {
        drafts.add((
          "请客户补充信息",
          if (zh) { "您好,为了尽快帮您处理,麻烦您补充一下相关的订单信息或截图,我们收到后马上跟进。" } else {
            "Hi, to help you as quickly as possible, could you please share the related order details or a screenshot? We will follow up as soon as we receive them.";
          },
          "依据不足(" # reasonText # "),先请客户补充信息,不编造事实。",
        ));
      };
    };
    let ids = List.empty<Nat>();
    for ((scenario, text, rationale) in drafts.values()) {
      let id = c.replies.counters.nextOptionId;
      c.replies.counters.nextOptionId += 1;
      c.replies.options.add(
        id,
        {
          id;
          groupRef = ref;
          caseId = cs.id;
          ruleId;
          templateId;
          scenario;
          topic = cs.topic;
          language = lang;
          draftText = text;
          rationaleZh = rationale;
          basisSummary = basis;
          evidence;
          status = #pendingReview;
          unverified;
          escalate = topic.escalate;
          privacyFlagged = flagged;
          createdAt = c.now;
          expiresAt = ?(c.now + optionTtlNs);
          reviewedBy = null;
          reviewedAt = null;
          reviewNote = null;
        },
      );
      ids.add(id);
    };
    p.optionsByCase.add(cs.id, ids.toArray());
    p.totals.replyOptions += ids.size();
    p.counters.replyOptions.generated += ids.size();
  };

  // ---------------------------------------------------------------- group mapping

  func mappingStep(c : Ctx, shrink : Nat) : Nat {
    let p = c.pipeline;
    let cnt = p.counters.groupMapping;
    let limit = scaled(mappingBatch, shrink);
    let ds = loadDir(c);
    let nameSpecs = Ingest.groupNameSpecs(c.ingest);
    let markers = Ingest.existingMarkers(c.knowledge);
    let it = switch (p.cursors.mappingCursor) {
      case (?k) { c.ingest.groups.entriesFrom(k) };
      case null { c.ingest.groups.entries() };
    };
    var n = 0;
    var finished = true;
    label scan for ((jid, g) in it) {
      if (?jid != p.cursors.mappingCursor) {
        if (n >= limit) { finished := false; break scan };
        if (g.currentCount > 0) { mapGroup(c, ds, nameSpecs, markers, jid) };
        n += 1;
        p.cursors.mappingCursor := ?jid;
      };
    };
    cnt.processed += n;
    cnt.remaining := sub(c.ingest.groups.size(), cnt.processed);
    if (finished) {
      cnt.finished := true;
      cnt.remaining := 0;
      p.stage := #packRefresh;
    };
    n;
  };

  func nameFromRows(c : Ctx, nameSpecs : Map.Map<Text, Ingest.NameSpec>, jid : Text) : Text {
    switch (c.pipeline.groupMessages.get(namePrefix # jid)) {
      case (?l) {
        switch (l.values().next()) {
          case (?rid) {
            switch (c.ingest.rawRows.get(rid)) {
              case (?row) {
                switch (nameSpecs.get(row.tab)) {
                  case (?s) { Ingest.cellOf(row.cells, s.nameCol) };
                  case null { "" };
                };
              };
              case null { "" };
            };
          };
          case null { "" };
        };
      };
      case null { "" };
    };
  };

  func mapGroup(c : Ctx, ds : Dir, nameSpecs : Map.Map<Text, Ingest.NameSpec>, markers : Map.Map<Text, Bool>, jid : Text) {
    let p = c.pipeline;
    let ref = T.groupRef(jid);
    let ledger = Ingest.ledgerIndexed(ds.idx, jid);
    var name = switch (ledger) { case (?l) { l.groupName }; case null { "" } };
    if (name == "") { name := nameFromRows(c, nameSpecs, jid) };
    let customer = switch (ledger) { case (?l) { l.customer }; case null { "" } };
    func unmatched(reason : Text) {
      let marker = "待核群[" # ref # "]";
      if (not markers.containsKey(marker)) {
        Ingest.addMissingException(c.knowledge, marker, reason, c.now);
        markers.add(marker, true);
      };
    };
    if (name != "" and customer != "") {
      switch (Plugin.addAutoMapping(c.plugin, c.pluginSync, name, customer, null, ?ref, c.now)) {
        case (#added(_)) {
          p.totals.groupMappings += 1;
          p.counters.groupMapping.generated += 1;
        };
        case (#updated(_)) { p.counters.groupMapping.generated += 1 };
        case (#kept(_)) {};
        case (#invalid) { unmatched("群名或客户名称不符合要求(为空或超过长度上限),群名与客户的对应关系待人工补充") };
      };
    } else {
      let reason = if (not ds.dir.hasLedgerTab) {
        "尚未上传客户台账,无法自动推断群名与客户的对应关系";
      } else if (ledger == null) { "客户台账中找不到该群,群名与客户的对应关系待人工补充" } else if (customer == "") {
        "客户台账中该群没有客户名称";
      } else { "已导入数据中找不到该群的群名" };
      unmatched(reason);
    };
  };

  // ---------------------------------------------------------------- reply option review

  public func effectiveStatus(o : Types.ReplyOption, now : Int) : Types.ReplyOptionStatus {
    switch (o.status, o.expiresAt) {
      case (#pendingReview or #approved, ?e) { if (now >= e) { #expired } else { o.status } };
      case _ { o.status };
    };
  };

  public func listOptions(replies : Types.ReplyState, offset : Nat, limit : Nat, status : ?Types.ReplyOptionStatus, groupRef : ?Text, now : Int) : Types.Page<Types.ReplyOption> {
    let lim = if (limit == 0 or limit > 200) { 200 } else { limit };
    let out = List.empty<Types.ReplyOption>();
    var total = 0;
    for ((_, o) in replies.options.reverseEntries()) {
      let st = effectiveStatus(o, now);
      let okStatus = switch (status) { case (?s) { s == st }; case null { true } };
      let okGroup = switch (groupRef) { case (?g) { g == o.groupRef }; case null { true } };
      if (okStatus and okGroup) {
        if (total >= offset and out.size() < lim) { out.add({ o with status = st }) };
        total += 1;
      };
    };
    let end = offset + out.size();
    { items = out.toArray(); total; nextOffset = if (end < total) { ?end } else { null } };
  };

  public func reviewOption(replies : Types.ReplyState, id : Nat, decision : Types.ReplyDecision, note : ?Text, caller : Principal, now : Int) : {
    #ok : Types.ReplyOption;
    #err : Types.ApiError;
  } {
    let ?o = replies.options.get(id) else return #err(#notFound);
    let st = effectiveStatus(o, now);
    if (decision == #approve) {
      if (st == #expired) { return #err(#conflict("该回复选项已过期,不能批准")) };
      if (o.escalate) { return #err(#conflict("该选项属于必须转人工话题,不能批准为可发送回复")) };
      if (o.privacyFlagged) { return #err(#conflict("该选项来源含隐私标记,不能批准")) };
    };
    let updated : Types.ReplyOption = {
      o with
      status = if (decision == #approve) { #approved } else { #rejected };
      reviewedBy = ?caller;
      reviewedAt = ?now;
      reviewNote = note;
    };
    replies.options.add(id, updated);
    #ok(updated);
  };

  public func batchApprove(replies : Types.ReplyState, ids : [Nat], caller : Principal, now : Int) : Types.BatchApproveResult {
    let approved = List.empty<Nat>();
    let skipped = List.empty<Types.SkippedOption>();
    for (id in ids.values()) {
      switch (replies.options.get(id)) {
        case null { skipped.add({ id; reasonZh = "回复选项不存在" }) };
        case (?o) {
          let st = effectiveStatus(o, now);
          if (o.privacyFlagged) { skipped.add({ id; reasonZh = "来源含隐私标记,已跳过" }) } else if (o.escalate) {
            skipped.add({ id; reasonZh = "属于必须转人工话题,已跳过" });
          } else if (st == #expired) { skipped.add({ id; reasonZh = "已过期,已跳过" }) } else if (st == #approved) {
            skipped.add({ id; reasonZh = "已经批准过" });
          } else if (st == #rejected) { skipped.add({ id; reasonZh = "已被驳回,需单独复核" }) } else {
            replies.options.add(id, { o with status = #approved; reviewedBy = ?caller; reviewedAt = ?now; reviewNote = ?"批量批准" });
            approved.add(id);
          };
        };
      };
    };
    { approved = approved.toArray(); skipped = skipped.toArray() };
  };
};
