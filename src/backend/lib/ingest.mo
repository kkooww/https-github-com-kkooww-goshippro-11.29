import Iter "mo:core/Iter";
import Map "mo:core/Map";
import List "mo:core/List";
import Nat "mo:core/Nat";
import Nat64 "mo:core/Nat64";
import Int "mo:core/Int";
import Text "mo:core/Text";
import Result "mo:core/Result";
import Runtime "mo:core/Runtime";
import Types "../types/common";
import T "ingest-text";
import Array "mo:core/Array";
import ReadStandard "read-standard";

// Ingest domain logic: chunked, idempotent upload of parsed CSV rows into the administrator-only evidence layer.
module {
  let maxChunkRows : Nat = 5000;
  let maxPage : Nat = 1000;
  let expectedTabs : Nat = 13;

  type Draft = {
    sessionId : Nat;
    groupJid : Text;
    nativeMessageId : Text;
    sentAt : ?Int;
    sender : Text;
    messageType : Text;
    body : Text;
    revoked : Bool;
    missing : Bool;
    rawRowId : Nat;
  };

  type MsgOutcome = { #added; #edited; #revoked; #unchanged };

  func lowerOpt(cur : ?Int, v : Int) : ?Int {
    switch (cur) {
      case (?a) { ?Int.min(a, v) };
      case null { ?v };
    };
  };

  func upperOpt(cur : ?Int, v : Int) : ?Int {
    switch (cur) {
      case (?a) { ?Int.max(a, v) };
      case null { ?v };
    };
  };

  func cellAt(cells : [Text], idx : ?Nat) : Text {
    switch (idx) {
      case (?i) { if (i < cells.size()) { cells[i] } else { "" } };
      case null { "" };
    };
  };

  // ----------------------------------------------------------------- sessions

  public func beginUpload(
    ingest : Types.IngestState,
    caller : Principal,
    tab : Text,
    fileName : Text,
    mode : Types.UploadMode,
    now : Int,
  ) : Result.Result<Nat, Types.ApiError> {
    if (T.trimWs(tab) == "" or tab.size() > 200) { return #err(#invalid("页签名称为空或过长")) };
    if (fileName.size() > 500) { return #err(#invalid("文件名过长")) };
    let normalized : Types.UploadMode = switch (mode) {
      case (#full) { #full };
      case (#incremental(o)) {
        let hours = if (o.overlapHours == 0) { Types.defaultOverlapHours } else { Nat.min(o.overlapHours, 720) };
        #incremental({ overlapHours = hours });
      };
    };
    let id = ingest.counters.nextSessionId;
    ingest.counters.nextSessionId := id + 1;
    ingest.sessions.add(
      id,
      {
        id;
        tab;
        fileName;
        mode = normalized;
        headerRowIndex = null;
        columns = [];
        startedBy = caller;
        startedAt = now;
        finishedAt = null;
        status = #open;
        rowsReceived = 0;
        rowsAdded = 0;
        rowsDuplicate = 0;
      },
    );
    #ok(id);
  };

  public func finishUpload(ingest : Types.IngestState, sessionId : Nat, now : Int) : Result.Result<Types.UploadSession, Types.ApiError> {
    let ?s = ingest.sessions.get(sessionId) else return #err(#notFound);
    if (s.status == #finished) { return #ok(s) };
    let done = { s with status = #finished; finishedAt = ?now };
    ingest.sessions.add(sessionId, done);
    #ok(done);
  };

  public func listSessions(ingest : Types.IngestState) : [Types.UploadSession] {
    ingest.sessions.reverseEntries().map(func (_, s) = s).toArray();
  };

  // A tab is in progress while an open session has confirmed chunks for it; it only counts as uploaded once finished.
  func inProgressTabs(ingest : Types.IngestState) : Map.Map<Text, Bool> {
    let out = Map.empty<Text, Bool>();
    for (s in ingest.sessions.values()) {
      if (s.status == #open) {
        let it = ingest.chunkLog.entriesFrom(chunkKey(s.id, 0));
        switch (it.next()) {
          case (?(_, r)) { if (r.sessionId == s.id) { out.add(s.tab, true) } };
          case null {};
        };
      };
    };
    out;
  };

  public func listTabs(ingest : Types.IngestState) : [Types.TabStat] {
    let busy = inProgressTabs(ingest);
    let out = List.empty<Types.TabStat>();
    for (t in ingest.tabs.values()) {
      if (not busy.containsKey(t.tab)) { out.add(t) };
    };
    out.toArray();
  };

  // ------------------------------------------------------------------ aggregates

  func groupFor(ingest : Types.IngestState, jid : Text) : Types.GroupAgg {
    switch (ingest.groups.get(jid)) {
      case (?g) { g };
      case null {
        let g : Types.GroupAgg = {
          jid;
          var distinctCount = 0;
          var firstAt = null;
          var lastAt = null;
          var currentCount = 0;
          var currentFirst = null;
          var currentLast = null;
          senders = Map.empty();
          var listed = false;
        };
        ingest.groups.add(jid, g);
        g;
      };
    };
  };

  func addSender(g : Types.GroupAgg, sender : Text) {
    let n = switch (g.senders.get(sender)) { case (?n) { n }; case null { 0 } };
    g.senders.add(sender, n + 1);
  };

  func removeSender(g : Types.GroupAgg, sender : Text) {
    switch (g.senders.get(sender)) {
      case (?n) { if (n <= 1) { g.senders.remove(sender) } else { g.senders.add(sender, n - 1) } };
      case null {};
    };
  };

  // Legacy messages below the backfill cursor are already folded in; messages at or above legacyMessageEnd are
  // folded in as they are written.
  func isFolded(ingest : Types.IngestState, id : Nat) : Bool {
    id >= ingest.agg.legacyMessageEnd or id < ingest.agg.messageCursor;
  };

  // ------------------------------------------------------------------ messages

  func insertMessage(ingest : Types.IngestState, d : Draft, version : Nat, previousId : ?Nat) : Nat {
    let id = ingest.counters.nextMessageId;
    ingest.counters.nextMessageId := id + 1;
    ingest.messages.add(
      id,
      {
        id;
        sessionId = d.sessionId;
        groupJid = d.groupJid;
        nativeMessageId = d.nativeMessageId;
        version;
        previousVersionId = previousId;
        sentAt = d.sentAt;
        sender = d.sender;
        messageType = d.messageType;
        body = d.body;
        isCurrent = not d.revoked;
        isRevoked = d.revoked;
        missingKeyEvidence = d.missing;
        rawRowId = d.rawRowId;
      },
    );
    // incremental aggregates (this message is at or above legacyMessageEnd, so backfill never sees it)
    let agg = ingest.agg;
    let g = groupFor(ingest, d.groupJid);
    if (previousId == null) {
      agg.distinctMessages += 1;
      g.distinctCount += 1;
      switch (d.sentAt) {
        case (?v) {
          g.firstAt := lowerOpt(g.firstAt, v);
          g.lastAt := upperOpt(g.lastAt, v);
        };
        case null {};
      };
    } else { agg.editVersions += 1 };
    if (d.revoked) { agg.revokedVersions += 1 };
    if (d.missing) { agg.missingEvidence += 1 };
    if (not d.revoked) {
      g.currentCount += 1;
      addSender(g, d.sender);
      switch (d.sentAt) {
        case (?v) {
          g.currentFirst := lowerOpt(g.currentFirst, v);
          g.currentLast := upperOpt(g.currentLast, v);
        };
        case null {};
      };
    };
    id;
  };

  // The previous latest version stops being current; its contribution to the group's current counters is removed
  // when it was already folded into them.
  func supersede(ingest : Types.IngestState, p : Types.ChatMessage) {
    if (p.isCurrent and not p.isRevoked and isFolded(ingest, p.id)) {
      switch (ingest.groups.get(p.groupJid)) {
        case (?g) {
          if (g.currentCount > 0) { g.currentCount -= 1 };
          removeSender(g, p.sender);
        };
        case null {};
      };
    };
    ingest.messages.add(p.id, { p with isCurrent = false });
  };

  let maxProbe : Nat64 = 32;

  // Finds the latest stored version of (jid, mid) through the compact hash index (verified against the stored message),
  // falling back to the legacy long-key index for messages stored before compact keys. `slot` is the free hash slot to
  // register a new latest version under.
  func lookupMessage(ingest : Types.IngestState, jid : Text, mid : Text) : { prev : ?Types.ChatMessage; slot : Nat64 } {
    let h = hashMessageKey(jid, mid);
    var i : Nat64 = 0;
    while (i < maxProbe) {
      let slot = h +% i;
      switch (ingest.messageHashIndex.get(slot)) {
        case null {
          var prev : ?Types.ChatMessage = null;
          if (ingest.agg.legacyMessageEnd > 0) {
            switch (ingest.messageIndex.get(jid # "|" # mid)) {
              case (?pid) { prev := ingest.messages.get(pid) };
              case null {};
            };
          };
          return { prev; slot };
        };
        case (?id) {
          switch (ingest.messages.get(id)) {
            case (?m) {
              if (m.groupJid == jid and m.nativeMessageId == mid) { return { prev = ?m; slot } };
            };
            case null {};
          };
        };
      };
      i += 1;
    };
    Runtime.trap("消息哈希冲突过多");
  };

  // Dedup key = (group JID, native message id). A changed body or a revocation appends a new version
  // and the previous latest version stops being current. Revoked versions are never current.
  func storeMessage(ingest : Types.IngestState, d : Draft) : MsgOutcome {
    let found = lookupMessage(ingest, d.groupJid, d.nativeMessageId);
    switch (found.prev) {
      case null {
        let id = insertMessage(ingest, d, 1, null);
        ingest.messageHashIndex.add(found.slot, id);
        if (d.revoked) { #revoked } else { #added };
      };
      case (?p) {
        if (p.body == d.body and p.isRevoked == d.revoked) { #unchanged } else {
          supersede(ingest, p);
          let id = insertMessage(ingest, d, p.version + 1, ?p.id);
          ingest.messageHashIndex.add(found.slot, id);
          if (d.revoked) { #revoked } else { #edited };
        };
      };
    };
  };

  // Verified lookup of a raw row by its compact hash; legacy rows are found through the long fingerprint.
  func lookupRow(ingest : Types.IngestState, tab : Text, cells : [Text]) : { #duplicate; #fresh : Nat64 } {
    let h = hashRow(tab, cells);
    var i : Nat64 = 0;
    while (i < maxProbe) {
      let slot = h +% i;
      switch (ingest.rawRowHashIndex.get(slot)) {
        case null {
          if (ingest.agg.legacyRawRowEnd > 0 and ingest.rawRowIndex.containsKey(T.rowFingerprint(tab, cells))) {
            return #duplicate;
          };
          return #fresh(slot);
        };
        case (?rid) {
          switch (ingest.rawRows.get(rid)) {
            case (?r) {
              if (r.tab == tab and r.cells == cells) { return #duplicate };
            };
            case null {};
          };
        };
      };
      i += 1;
    };
    Runtime.trap("行哈希冲突过多");
  };

  // -------------------------------------------------------------------- chunks

  public func appendChunk(
    ingest : Types.IngestState,
    sessionId : Nat,
    chunk : Types.ChunkInput,
    now : Int,
  ) : Result.Result<Types.ChunkResult, Types.ApiError> {
    let ?session = ingest.sessions.get(sessionId) else return #err(#notFound);
    if (chunk.firstRowIndex >= 4294967296) { return #err(#invalid("起始行号过大")) };
    let ck = chunkKey(sessionId, chunk.firstRowIndex);
    // Resubmission of a confirmed chunk: repeat the stored result, write nothing.
    switch (ingest.chunkLog.get(ck)) {
      case (?rec) {
        if (rec.rowCount != chunk.rows.size()) { return #err(#conflict("该批次起始行已确认,但行数不一致")) };
        return #ok({ rec.result with alreadyApplied = true });
      };
      case null {};
    };
    if (session.status != #open) { return #err(#conflict("上传会话已结束")) };
    if (chunk.tab != session.tab) { return #err(#invalid("页签与会话不一致")) };
    if (chunk.rows.size() > maxChunkRows) { return #err(#invalid("单批最多 5000 行,请分批上传")) };

    let headers = chunk.columns.map(T.norm);
    let jidCol = T.findCol(headers, T.jidWords, T.jidNot);
    let msgCol = T.findCol(headers, T.msgWords, T.msgNot);
    let chat = jidCol != null and msgCol != null;
    let timeCol = T.findCol(headers, T.timeWords, T.timeNot);
    let senderCol = T.findCol(headers, T.senderWords, T.senderNot);
    let kindCol = T.findCol(headers, T.kindWords, []);
    let bodyCol = T.findCol(headers, T.bodyWords, T.bodyNot);
    let revCol = T.findCol(headers, T.revokeWords, []);

    let prevTab = ingest.tabs.get(chunk.tab);
    var lo : ?Int = switch (prevTab) { case (?p) { p.timeStart }; case null { null } };
    var hi : ?Int = switch (prevTab) { case (?p) { p.timeEnd }; case null { null } };
    var added = 0;
    var duplicates = 0;
    var messagesAdded = 0;
    var messagesEdited = 0;
    var messagesRevoked = 0;
    var missingEvidence = 0;
    var rowIndex = chunk.firstRowIndex;

    for (cells in chunk.rows.values()) {
      switch (lookupRow(ingest, chunk.tab, cells)) {
        case (#duplicate) { duplicates += 1 };
        case (#fresh(slot)) {
          let rid = ingest.counters.nextRawRowId;
          ingest.counters.nextRawRowId := rid + 1;
          ingest.rawRows.add(rid, { id = rid; sessionId; tab = chunk.tab; rowIndex; cells; rowKey = ""; uploadedAt = now });
          ingest.rawRowHashIndex.add(slot, rid);
          added += 1;
          let sentAt = T.parseTime(cellAt(cells, timeCol));
          switch (sentAt) {
            case (?v) {
              lo := lowerOpt(lo, v);
              hi := upperOpt(hi, v);
            };
            case null {};
          };
          if (not chat) {
            let jid = T.trimWs(cellAt(cells, jidCol));
            if (jid != "") { groupFor(ingest, jid).listed := true };
          };
          if (chat) {
            let jid = T.trimWs(cellAt(cells, jidCol));
            let mid = T.trimWs(cellAt(cells, msgCol));
            if (jid != "" and mid != "") {
              let kind = cellAt(cells, kindCol);
              let body = cellAt(cells, bodyCol);
              let revoked = T.isRevokedRow(kind, body, cellAt(cells, revCol));
              let missing = not revoked and T.isMedia(kind) and T.trimWs(body) == "";
              let outcome = storeMessage(
                ingest,
                {
                  sessionId;
                  groupJid = jid;
                  nativeMessageId = mid;
                  sentAt;
                  sender = cellAt(cells, senderCol);
                  messageType = kind;
                  body;
                  revoked;
                  missing;
                  rawRowId = rid;
                },
              );
              switch (outcome) {
                case (#added) { messagesAdded += 1 };
                case (#edited) { messagesEdited += 1 };
                case (#revoked) { messagesRevoked += 1 };
                case (#unchanged) {};
              };
              if (missing and outcome != #unchanged) { missingEvidence += 1 };
            };
          };
        };
      };
      rowIndex += 1;
    };

    let received = chunk.rows.size();
    ingest.tabs.add(
      chunk.tab,
      {
        tab = chunk.tab;
        headerRowIndex = chunk.headerRowIndex;
        columns = chunk.columns;
        rowCount = (switch (prevTab) { case (?p) { p.rowCount }; case null { 0 } }) + added;
        timeStart = lo;
        timeEnd = hi;
        lastSessionId = sessionId;
        lastUploadedAt = now;
      },
    );
    ingest.sessions.add(
      sessionId,
      {
        session with
        headerRowIndex = ?chunk.headerRowIndex;
        columns = chunk.columns;
        rowsReceived = session.rowsReceived + received;
        rowsAdded = session.rowsAdded + added;
        rowsDuplicate = session.rowsDuplicate + duplicates;
      },
    );
    let result : Types.ChunkResult = {
      received;
      added;
      duplicates;
      messagesAdded;
      messagesEdited;
      messagesRevoked;
      missingKeyEvidence = missingEvidence;
      alreadyApplied = false;
    };
    ingest.chunkLog.add(ck, { sessionId; firstRowIndex = chunk.firstRowIndex; rowCount = received; confirmedAt = now; result });
    #ok(result);
  };

  // ---------------------------------------------------------------- dictionary

  type MsgStats = { distinct : Nat; edits : Nat; revoked : Nat; missing : Nat };

  func messageStats(ingest : Types.IngestState) : MsgStats {
    let a = ingest.agg;
    { distinct = a.distinctMessages; edits = a.editVersions; revoked = a.revokedVersions; missing = a.missingEvidence };
  };

  // Reads the accumulated aggregates. While legacy data is still being folded in (backfill), the figures are partial
  // and a gap line says so.
  public func dictionary(ingest : Types.IngestState) : [Types.DataDictionaryEntry] {
    let stats = messageStats(ingest);
    let pending = remaining(ingest.agg.legacyMessageEnd, ingest.agg.messageCursor);
    let busy = inProgressTabs(ingest);
    let out = List.empty<Types.DataDictionaryEntry>();
    for (t in ingest.tabs.values()) {
      let headers = t.columns.map(T.norm);
      let chat = T.isChatHeaders(headers);
      let tabName = T.norm(t.tab);
      let daily = T.has(tabName, ["每日", "日报", "摘要", "daily", "summary", "日汇总"]);
      let hidden = T.has(tabName, ["隐藏", "hidden"]);
      let gaps = List.empty<Text>();
      if (t.rowCount == 0) { gaps.add("无数据行") };
      if (busy.containsKey(t.tab)) { gaps.add("该页签仍有未完成的上传,行数为已确认部分") };
      if (T.findCol(headers, T.timeWords, T.timeNot) == null) { gaps.add("未识别到时间列,无法给出时间范围") };
      gaps.add("历史完整性未知:仅反映已上传的导出范围");
      if (chat) {
        if (pending > 0) { gaps.add("累计统计尚在补算:仍有 " # pending.toText() # " 条旧消息未汇总,以下数字暂不完整(运行跨文件汇总可继续补算)") };
        if (stats.missing > 0) { gaps.add(stats.missing.toText() # " 条图片/语音/视频/文档消息无正文(关键证据缺失)") };
        if (stats.revoked > 0) { gaps.add(stats.revoked.toText() # " 个撤回版本,不作现行事实") };
        if (stats.edits > 0) { gaps.add(stats.edits.toText() # " 个编辑版本,保留版本链") };
      };
      if (hidden) { gaps.add("隐藏页签为过期快照,不能作为现行事实") };
      let tz = if (daily) {
        "北京时间(UTC+8);本页签混用 +08:00 与 UTC(Z) 两种写法,按各自偏移换算;无后缀按北京时间";
      } else { "北京时间(UTC+8);无时区后缀按北京时间,带偏移的按偏移换算" };
      out.add({
        tab = t.tab;
        fields = if (chat) { t.columns.map(func c = { name = c; meaning = T.fieldMeaning(c) }) } else {
          let meanings = ReadStandard.fieldMeanings(t.tab, t.columns);
          Array.tabulate(t.columns.size(), func i = { name = t.columns[i]; meaning = meanings[i] });
        };
        headerRowIndex = t.headerRowIndex;
        primaryKey = if (chat) { "(群 JID, 原生消息 ID)" } else { "整行内容指纹(页签 + 全部单元格哈希),无原生主键" };
        rowCount = t.rowCount;
        timeStart = t.timeStart;
        timeEnd = t.timeEnd;
        timeZone = tz;
        gaps = gaps.toArray();
        risk = if (chat) { "高:含手机号、群 JID、报价与引用;原始行仅管理员可见,检索层只用脱敏内容" } else {
          "中:可能含金额、客户信息;原始行仅管理员可见";
        };
      });
    };
    out.toArray();
  };

  // ------------------------------------------------------------------ coverage

  // Reads ingest.groups (distinct messages per group, groups listed in list tabs without messages) and ingest.agg totals.
  public func coverage(ingest : Types.IngestState) : Types.CoverageReport {
    let stats = messageStats(ingest);
    let pending = remaining(ingest.agg.legacyMessageEnd, ingest.agg.messageCursor);
    let pendingRows = remaining(ingest.agg.legacyRawRowEnd, ingest.agg.rawRowCursor);
    let groups = List.empty<Types.GroupCoverage>();
    var withMsgs = 0;
    var without = 0;
    for (g in ingest.groups.values()) {
      if (g.distinctCount > 0) {
        withMsgs += 1;
        groups.add({
          groupRef = T.groupRef(g.jid);
          messageCount = g.distinctCount;
          firstAt = g.firstAt;
          lastAt = g.lastAt;
          collectionStatus = "已采集到消息(是否为完整历史未知)";
        });
      };
    };
    for (g in ingest.groups.values()) {
      if (g.distinctCount == 0 and g.listed) {
        without += 1;
        groups.add({
          groupRef = T.groupRef(g.jid);
          messageCount = 0;
          firstAt = null;
          lastAt = null;
          collectionStatus = "无消息:未采集或该群确无发言,无法区分";
        });
      };
    };

    let busy = inProgressTabs(ingest);
    var tabCount = 0;
    for (k in ingest.tabs.keys()) {
      if (not busy.containsKey(k)) { tabCount += 1 };
    };
    let missingItems = List.empty<Text>();
    if (tabCount < expectedTabs) {
      missingItems.add("预期 " # expectedTabs.toText() # " 个页签,已上传 " # tabCount.toText() # " 个,其余尚缺");
    };
    if (busy.size() > 0) { missingItems.add(busy.size().toText() # " 个页签仍有未完成的上传,未计入已上传页签") };
    if (pending > 0 or pendingRows > 0) {
      missingItems.add("累计统计尚在补算:旧数据仍有 " # pending.toText() # " 条消息、" # pendingRows.toText() # " 行群清单待汇总,群覆盖暂不完整(运行跨文件汇总可继续补算)");
    };
    if (ingest.messages.size() == 0) { missingItems.add("尚未上传聊天消息页签,无法统计群覆盖") };
    missingItems.add("历史完整性未知:无法确认导出是否覆盖每个群的全部历史");
    missingItems.add("隐藏的群-客户总览为过期快照,不能作为现行事实,需人工核对");
    if (without > 0) { missingItems.add(without.toText() # " 个群在群清单中出现但没有任何消息") };
    if (stats.missing > 0) { missingItems.add(stats.missing.toText() # " 条媒体消息无正文:关键证据缺失") };
    if (stats.revoked > 0) { missingItems.add(stats.revoked.toText() # " 个撤回版本不作为现行事实") };

    {
      groupsWithMessages = withMsgs;
      groupsWithoutMessages = without;
      groups = groups.toArray();
      collectionStatus = "半成品:已上传 " # tabCount.toText() # "/" # expectedTabs.toText() # " 个页签,消息 " # stats.distinct.toText() # " 条;每周增量并保留 48 小时重叠窗口";
      historyCompletenessUnknown = true;
      staleHiddenSnapshot = true;
      missingItems = missingItems.toArray();
    };
  };

  // ------------------------------------------------------------------- exports

  func toDeid(m : Types.ChatMessage) : Types.DeidMessage {
    {
      id = m.id;
      groupRef = T.groupRef(m.groupJid);
      messageRef = m.nativeMessageId;
      version = m.version;
      sentAt = m.sentAt;
      senderRole = T.senderRef(m.sender);
      messageType = m.messageType;
      bodyDeidentified = T.maskText(m.body);
      isCurrent = m.isCurrent;
      isRevoked = m.isRevoked;
      missingKeyEvidence = m.missingKeyEvidence;
    };
  };

  // Message ids are sequential from 0, so offset is also the id to resume from.
  public func deidPage(ingest : Types.IngestState, offset : Nat, limit : Nat) : Types.Page<Types.DeidMessage> {
    let cap = Nat.min(limit, maxPage);
    let items = List.empty<Types.DeidMessage>();
    let it = ingest.messages.entriesFrom(offset);
    while (items.size() < cap) {
      switch (it.next()) {
        case (?(_, m)) { items.add(toDeid(m)) };
        case null { return { items = items.toArray(); total = ingest.messages.size(); nextOffset = null } };
      };
    };
    let next = offset + items.size();
    { items = items.toArray(); total = ingest.messages.size(); nextOffset = if (next < ingest.messages.size()) { ?next } else { null } };
  };

  public func rawMessagesPage(ingest : Types.IngestState, offset : Nat, limit : Nat) : Types.Page<Types.ChatMessage> {
    let cap = Nat.min(limit, maxPage);
    let items = List.empty<Types.ChatMessage>();
    let it = ingest.messages.entriesFrom(offset);
    while (items.size() < cap) {
      switch (it.next()) {
        case (?(_, m)) { items.add(m) };
        case null { return { items = items.toArray(); total = ingest.messages.size(); nextOffset = null } };
      };
    };
    let next = offset + items.size();
    { items = items.toArray(); total = ingest.messages.size(); nextOffset = if (next < ingest.messages.size()) { ?next } else { null } };
  };

  // Without a tab filter, offset is a row position; with a tab filter, offset is a row id cursor
  // and nextOffset is the id to continue from.
  public func rawRowsPage(ingest : Types.IngestState, tab : ?Text, offset : Nat, limit : Nat) : Types.Page<Types.RawRow> {
    let cap = Nat.min(limit, maxPage);
    let items = List.empty<Types.RawRow>();
    let total = switch (tab) {
      case (?t) {
        switch (ingest.tabs.get(t)) {
          case (?s) { s.rowCount };
          case null { 0 };
        };
      };
      case null { ingest.rawRows.size() };
    };
    let it = ingest.rawRows.entriesFrom(offset);
    var nextOffset : ?Nat = null;
    var done = false;
    while (not done) {
      switch (it.next()) {
        case null { done := true };
        case (?(id, r)) {
          let matches = switch (tab) {
            case (?t) { r.tab == t };
            case null { true };
          };
          if (matches) {
            if (items.size() < cap) { items.add(r) } else {
              nextOffset := ?id;
              done := true;
            };
          };
        };
      };
    };
    { items = items.toArray(); total; nextOffset };
  };

  // ------------------------------------------------ directory: staff, members, customer ledger

  public type StaffEntry = { phone : Text; name : Text; role : Text; authority : Bool };
  public type MemberEntry = { groupKey : Text; phone : Text; name : Text; role : Text };
  // groupName is the group title from the ledger when the tab has a group name column ("" otherwise).
  public type LedgerEntry = { groupKey : Text; customer : Text; owner : Text; groupName : Text };

  public type Directory = {
    staff : [StaffEntry];
    members : [MemberEntry];
    ledger : [LedgerEntry];
    hasStaffTab : Bool;
    hasMembersTab : Bool;
    hasLedgerTab : Bool;
  };

  type TabKind = { #staff; #members; #ledger };

  type TabSpec = {
    kind : TabKind;
    headerNorm : [Text];
    phoneCol : ?Nat;
    nameCol : ?Nat;
    roleCol : ?Nat;
    authCol : ?Nat;
    groupCol : ?Nat;
    customerCol : ?Nat;
    ownerCol : ?Nat;
    groupNameCol : ?Nat;
  };

  // Header words of a group title column (WhatsApp group name), never a JID or member column.
  let groupNameWords : [Text] = ["群名称", "群名", "群聊名称", "群组名称", "群标题", "会话名称", "groupname", "groupsubject", "chatname", "chattitle", "grouptitle", "subject"];
  let groupNameNot : [Text] = ["jid", "id", "编号", "成员", "member", "发言", "sender", "participant", "客户", "customer"];

  func tabKind(tabName : Text) : ?TabKind {
    let n = T.norm(tabName);
    if (T.has(n, ["隐藏", "hidden"])) { return null };
    if (T.has(n, ["群成员", "member", "participant"])) { return ?#members };
    if (T.has(n, ["我方", "员工", "staff", "employee", "人员", "内部", "company", "team", "团队"])) { return ?#staff };
    if (T.has(n, ["台账", "ledger", "客户"])) { return ?#ledger };
    null;
  };

  // Columns are located by header words, never by fixed positions.
  func specFor(kind : TabKind, columns : [Text]) : TabSpec {
    let h = columns.map(T.norm);
    let groupCol = switch (T.findCol(h, ["群键", "groupkey", "群key", "groupjid", "群jid", "群组jid", "群聊jid", "chatjid", "remotejid", "群id", "groupid"], ["成员", "发言", "sender", "member"])) {
      case (?c) { ?c };
      case null {
        T.findCol(h, ["群", "group"], ["成员", "member", "名称", "name", "数", "count", "phone", "手机", "电话", "发送", "sender", "participant", "客户", "customer", "负责", "owner"]);
      };
    };
    {
      kind;
      headerNorm = h;
      phoneCol = T.findCol(h, ["手机", "电话", "phone", "mobile", "whatsapp", "号码", "number", "jid", "账号"], ["群", "group"]);
      nameCol = T.findCol(h, ["姓名", "名字", "昵称", "显示名", "名称", "name", "nick", "display"], ["群", "group", "客户", "customer", "公司", "company", "手机", "电话", "phone"]);
      roleCol = T.findCol(h, ["角色", "岗位", "职责", "职位", "身份", "role", "position", "title", "side"], ["权限", "审批"]);
      authCol = T.findCol(h, ["拍板", "审批", "决策", "权限", "authority", "approve", "decision"], []);
      groupCol;
      customerCol = T.findCol(h, ["客户名称", "客户简称", "客户名", "客户", "customer", "公司", "company", "account", "品牌"], ["群", "group", "id", "编号", "负责", "owner", "等级", "经理", "manager", "归属", "销售"]);
      ownerCol = T.findCol(h, ["默认归属", "默认负责", "负责人", "归属", "owner", "销售", "业务", "客服", "跟进", "assignee", "对接"], ["群", "group", "客户名", "customer"]);
      groupNameCol = T.findCol(h, groupNameWords, groupNameNot);
    };
  };

  // Tabs whose rows feed the directory (staff, group members, customer ledger), by tab name.
  func directorySpecs(ingest : Types.IngestState) : Map.Map<Text, TabSpec> {
    let specs = Map.empty<Text, TabSpec>();
    for (t in ingest.tabs.values()) {
      if (not T.isChatHeaders(t.columns.map(T.norm))) {
        switch (tabKind(t.tab)) {
          case (?k) { specs.add(t.tab, specFor(k, t.columns)) };
          case null {};
        };
      };
    };
    specs;
  };

  public func directoryTabs(ingest : Types.IngestState) : Map.Map<Text, Bool> {
    let out = Map.empty<Text, Bool>();
    for (k in directorySpecs(ingest).keys()) { out.add(k, true) };
    out;
  };

  // Directory built from the given raw row ids only (rows of directory tabs collected in bounded batches).
  public func directoryFromRows(ingest : Types.IngestState, rowIds : [Nat]) : Directory {
    dirFromIter(ingest, rowIds.values().filterMap(func(id : Nat) : ?Types.RawRow = ingest.rawRows.get(id)));
  };

  // Tabs (chat or list) that carry both a group JID column and a group title column.
  public type NameSpec = { jidCol : Nat; nameCol : Nat };

  public func groupNameSpecs(ingest : Types.IngestState) : Map.Map<Text, NameSpec> {
    let out = Map.empty<Text, NameSpec>();
    for (t in ingest.tabs.values()) {
      let h = t.columns.map(T.norm);
      let jidCol = switch (T.findCol(h, T.jidWords, T.jidNot)) {
        case (?c) { ?c };
        case null { T.findCol(h, ["群键", "groupkey", "群key"], ["成员", "member"]) };
      };
      switch (jidCol, T.findCol(h, groupNameWords, groupNameNot)) {
        case (?j, ?n) { if (j != n) { out.add(t.tab, { jidCol = j; nameCol = n }) } };
        case _ {};
      };
    };
    out;
  };

  public func cellOf(cells : [Text], idx : Nat) : Text { T.trimWs(cellAt(cells, ?idx)) };

  func truthy(s : Text) : Bool {
    let n = T.norm(s);
    if (n == "") { return false };
    if (T.has(n, ["否", "无", "不", "false", "no"])) { return false };
    n == "1" or n == "y" or T.has(n, ["是", "有", "可", "yes", "true", "授权", "拥有"]);
  };

  public func buildDirectory(ingest : Types.IngestState) : Directory {
    dirFromIter(ingest, ingest.rawRows.values());
  };

  func dirFromIter(ingest : Types.IngestState, rows : Iter.Iter<Types.RawRow>) : Directory {
    let specs = directorySpecs(ingest);
    let staff = List.empty<StaffEntry>();
    let members = List.empty<MemberEntry>();
    let ledger = List.empty<LedgerEntry>();
    var hasStaff = false;
    var hasMembers = false;
    var hasLedger = false;
    for (s in specs.values()) {
      switch (s.kind) {
        case (#staff) { hasStaff := true };
        case (#members) { hasMembers := true };
        case (#ledger) { hasLedger := true };
      };
    };
    if (specs.size() > 0) {
      for (r in rows) {
        switch (specs.get(r.tab)) {
          case null {};
          case (?spec) {
            let isHeaderRow = r.cells.map(T.norm) == spec.headerNorm;
            if (not isHeaderRow) {
              let phone = T.phoneKey(cellAt(r.cells, spec.phoneCol));
              let name = T.trimWs(cellAt(r.cells, spec.nameCol));
              let role = T.trimWs(cellAt(r.cells, spec.roleCol));
              let groupKey = T.trimWs(cellAt(r.cells, spec.groupCol));
              switch (spec.kind) {
                case (#staff) {
                  if (phone != "" or name != "") {
                    staff.add({ phone; name; role; authority = truthy(cellAt(r.cells, spec.authCol)) });
                  };
                };
                case (#members) {
                  if (phone != "" or name != "") { members.add({ groupKey; phone; name; role }) };
                };
                case (#ledger) {
                  if (groupKey != "") {
                    ledger.add({
                      groupKey;
                      customer = T.trimWs(cellAt(r.cells, spec.customerCol));
                      owner = T.trimWs(cellAt(r.cells, spec.ownerCol));
                      groupName = T.trimWs(cellAt(r.cells, spec.groupNameCol));
                    });
                  };
                };
              };
            };
          };
        };
      };
    };
    {
      staff = staff.toArray();
      members = members.toArray();
      ledger = ledger.toArray();
      hasStaffTab = hasStaff;
      hasMembersTab = hasMembers;
      hasLedgerTab = hasLedger;
    };
  };

  public type Side = { #staff : { role : Text; authority : Bool }; #customer; #unknown };

  func oursRole(role : Text) : Bool {
    T.has(T.norm(role), ["我方", "内部", "员工", "staff", "internal", "客服", "销售", "运营", "业务", "经理", "manager", "同事", "company"]);
  };

  func customerRole(role : Text) : Bool {
    T.has(T.norm(role), ["客户", "customer", "client", "外部", "external", "买家", "buyer"]);
  };

  // Role matching order: phone against the staff tab, then the group members tab, then a display name only when
  // exactly one staff entry and the members tab agree on it. Conflicts and unmatched senders stay #unknown.
  public func classify(dir : Directory, groupJid : Text, sender : Text) : Side {
    let pk = T.phoneKey(sender);
    if (pk != "") {
      switch (dir.staff.find(func e = e.phone == pk)) {
        case (?e) {
          return #staff({ role = if (e.role == "") { "我方人员" } else { e.role }; authority = e.authority });
        };
        case null {};
      };
      let mine = dir.members.filter(func m = m.phone == pk and (m.groupKey == "" or m.groupKey == groupJid));
      if (mine.size() == 0) { return #unknown };
      let ours = mine.any(func m = oursRole(m.role));
      let cust = mine.any(func m = customerRole(m.role));
      if (ours and not cust) { return #staff({ role = "我方(群成员表)"; authority = false }) };
      if (cust and not ours) { return #customer };
      return #unknown;
    };
    let n = T.norm(sender);
    if (n == "") { return #unknown };
    let staffHits = dir.staff.filter(func e = T.norm(e.name) == n);
    let memberHits = dir.members.filter(func m = T.norm(m.name) == n and (m.groupKey == "" or m.groupKey == groupJid));
    if (staffHits.size() == 1 and memberHits.size() >= 1) {
      let phone = staffHits[0].phone;
      if (phone != "" and memberHits.all(func m = m.phone == phone)) {
        let e = staffHits[0];
        return #staff({ role = if (e.role == "") { "我方人员" } else { e.role }; authority = e.authority });
      };
    };
    #unknown;
  };

  func ledgerFor(dir : Directory, jid : Text) : ?LedgerEntry {
    let ref = T.groupRef(jid);
    dir.ledger.find(func e = e.groupKey == jid or e.groupKey == ref);
  };

  // ------------------------------------------------------------ unmatched groups

  type GroupAgg2 = { var count : Nat; var first : ?Int; var last : ?Int; senders : Map.Map<Text, Bool> };

  func groupAggregates(ingest : Types.IngestState) : Map.Map<Text, GroupAgg2> {
    let agg = Map.empty<Text, GroupAgg2>();
    for (m in ingest.messages.values()) {
      let g = switch (agg.get(m.groupJid)) {
        case (?g) { g };
        case null {
          let created : GroupAgg2 = { var count = 0; var first = null; var last = null; senders = Map.empty() };
          agg.add(m.groupJid, created);
          created;
        };
      };
      if (m.isCurrent and not m.isRevoked) {
        g.count += 1;
        g.senders.add(m.sender, true);
        switch (m.sentAt) {
          case (?v) {
            g.first := lowerOpt(g.first, v);
            g.last := upperOpt(g.last, v);
          };
          case null {};
        };
      };
    };
    agg;
  };

  func evaluateGroup(dir : Directory, jid : Text, g : GroupAgg2) : ?Types.UnmatchedGroup {
    let matched = ledgerFor(dir, jid) != null;
    var unverified = 0;
    for (s in g.senders.keys()) {
      switch (classify(dir, jid, s)) {
        case (#unknown) { unverified += 1 };
        case _ {};
      };
    };
    buildUnmatched(dir, jid, matched, unverified, g.count, g.first, g.last);
  };

  func buildUnmatched(dir : Directory, jid : Text, matched : Bool, unverified : Nat, count : Nat, first : ?Int, last : ?Int) : ?Types.UnmatchedGroup {
    if (matched and unverified == 0) { return null };
    let reasons = List.empty<Text>();
    if (not dir.hasLedgerTab) { reasons.add("尚未上传客户台账页签,无法匹配客户与默认归属") } else if (not matched) {
      reasons.add("客户台账中找不到该群键");
    };
    if (unverified > 0) {
      if (not dir.hasStaffTab and not dir.hasMembersTab) {
        reasons.add("未上传我方人员表/群成员表," # unverified.toText() # " 位发言人角色未核实");
      } else {
        reasons.add(unverified.toText() # " 位发言人无法在我方人员表/群成员表中唯一匹配,角色待核实");
      };
    };
    ?{
      groupRef = T.groupRef(jid);
      reason = reasons.values().join(";");
      customerMatched = matched;
      unverifiedSenders = unverified;
      messageCount = count;
      firstAt = first;
      lastAt = last;
    };
  };

  // Iterates the accumulated per-group aggregates (current, non-revoked messages) with the indexed directory lookup.
  public func unmatchedGroups(ingest : Types.IngestState, dir : Directory) : [Types.UnmatchedGroup] {
    let idx = indexDirectory(dir);
    let out = List.empty<Types.UnmatchedGroup>();
    for (g in ingest.groups.values()) {
      if (g.currentCount > 0) {
        switch (evaluateIndexed(dir, idx, g)) {
          case (?u) { out.add(u) };
          case null {};
        };
      };
    };
    out.toArray();
  };

  // Adds each unmatched group once as a missing-item exception (idempotent by group reference). Returns how many were added.
  public func registerUnmatched(knowledge : Types.KnowledgeState, groups : [Types.UnmatchedGroup], now : Int) : Nat {
    var added = 0;
    for (g in groups.values()) {
      let marker = "待核群[" # g.groupRef # "]";
      var exists = false;
      for (e in knowledge.exceptions.values()) {
        if (e.kind == #missing and e.description.startsWith(#text marker)) { exists := true };
      };
      if (not exists) {
        addMissingException(knowledge, marker, g.reason, now);
        added += 1;
      };
    };
    added;
  };

  // ----------------------------------------------- compact keys, resume, summary (contract stubs)

  // 64-bit hash of (tab, cells) used as the compact raw row dedup key. Same input, same hash.
  public func hashRow(tab : Text, cells : [Text]) : Nat64 {
    T.hashRowKey(tab, cells);
  };

  // 64-bit hash of (groupJid, nativeMessageId) used as the compact message dedup key.
  public func hashMessageKey(groupJid : Text, nativeMessageId : Text) : Nat64 {
    T.hashMsgKey(groupJid, nativeMessageId);
  };

  // chunkLog key: sessionId * 4294967296 + firstRowIndex.
  public func chunkKey(sessionId : Nat, firstRowIndex : Nat) : Nat {
    sessionId * 4294967296 + firstRowIndex;
  };

  func progressOf(ingest : Types.IngestState, s : Types.UploadSession) : Types.UploadProgress {
    let chunks = List.empty<Types.ChunkConfirmation>();
    var rows = 0;
    var next = 0;
    let end = chunkKey(s.id + 1, 0);
    let it = ingest.chunkLog.entriesFrom(chunkKey(s.id, 0));
    var going = true;
    while (going) {
      switch (it.next()) {
        case null { going := false };
        case (?(k, r)) {
          if (k >= end) { going := false } else {
            chunks.add({ firstRowIndex = r.firstRowIndex; rowCount = r.rowCount });
            rows += r.rowCount;
            next := Nat.max(next, r.firstRowIndex + r.rowCount);
          };
        };
      };
    };
    {
      sessionId = s.id;
      tab = s.tab;
      fileName = s.fileName;
      status = s.status;
      startedAt = s.startedAt;
      finishedAt = s.finishedAt;
      chunksConfirmed = chunks.size();
      rowsConfirmed = rows;
      nextRowIndex = next;
      chunks = chunks.toArray();
    };
  };

  // Resume information of one session (confirmed chunks in firstRowIndex order). null when the session does not exist.
  public func uploadProgress(ingest : Types.IngestState, sessionId : Nat) : ?Types.UploadProgress {
    switch (ingest.sessions.get(sessionId)) {
      case (?s) { ?progressOf(ingest, s) };
      case null { null };
    };
  };

  // Sessions still open, newest first, at most 50.
  public func openUploads(ingest : Types.IngestState) : [Types.UploadProgress] {
    let out = List.empty<Types.UploadProgress>();
    let it = ingest.sessions.reverseEntries();
    var going = true;
    while (going and out.size() < 50) {
      switch (it.next()) {
        case null { going := false };
        case (?(_, s)) {
          if (s.status == #open) { out.add(progressOf(ingest, s)) };
        };
      };
    };
    out.toArray();
  };

  func backfillDone(ingest : Types.IngestState) : Bool {
    ingest.agg.messageCursor >= ingest.agg.legacyMessageEnd and ingest.agg.rawRowCursor >= ingest.agg.legacyRawRowEnd;
  };

  func remaining(end : Nat, cursor : Nat) : Nat {
    if (cursor >= end) { 0 } else { end - cursor };
  };

  // ------------------------------------------------------------ compaction

  // Deletes at most `budget` chunkLog entries of one session; returns how many were deleted.
  func removeChunksOf(ingest : Types.IngestState, sessionId : Nat, budget : Nat) : Nat {
    let keys = List.empty<Nat>();
    let end = chunkKey(sessionId + 1, 0);
    let it = ingest.chunkLog.entriesFrom(chunkKey(sessionId, 0));
    var going = true;
    while (going and keys.size() < budget) {
      switch (it.next()) {
        case null { going := false };
        case (?(k, _)) {
          if (k >= end) { going := false } else { keys.add(k) };
        };
      };
    };
    for (k in keys.values()) { ingest.chunkLog.remove(k) };
    keys.size();
  };

  func hasFinishedChunks(ingest : Types.IngestState) : Bool {
    for (s in ingest.sessions.values()) {
      if (s.status == #finished) {
        let it = ingest.chunkLog.entriesFrom(chunkKey(s.id, 0));
        switch (it.next()) {
          case (?(k, _)) { if (k < chunkKey(s.id + 1, 0)) { return true } };
          case null {};
        };
      };
    };
    false;
  };

  // Makes sure a legacy raw row stays deduplicated through the compact hash index before its long key is dropped.
  // An existing verified entry for the same row is left untouched.
  func foldRawRow(ingest : Types.IngestState, rid : Nat) {
    let ?r = ingest.rawRows.get(rid) else return;
    let h = hashRow(r.tab, r.cells);
    var i : Nat64 = 0;
    while (i < maxProbe) {
      let slot = h +% i;
      switch (ingest.rawRowHashIndex.get(slot)) {
        case null {
          ingest.rawRowHashIndex.add(slot, rid);
          return;
        };
        case (?other) {
          if (other == rid) { return };
          switch (ingest.rawRows.get(other)) {
            case (?o) { if (o.tab == r.tab and o.cells == r.cells) { return } };
            case null {};
          };
        };
      };
      i += 1;
    };
  };

  // Same for the latest-version pointer of a legacy message; a newer hash entry for the same message wins.
  func foldLegacyMessage(ingest : Types.IngestState, pid : Nat) {
    let ?m = ingest.messages.get(pid) else return;
    let h = hashMessageKey(m.groupJid, m.nativeMessageId);
    var i : Nat64 = 0;
    while (i < maxProbe) {
      let slot = h +% i;
      switch (ingest.messageHashIndex.get(slot)) {
        case null {
          ingest.messageHashIndex.add(slot, pid);
          return;
        };
        case (?other) {
          if (other == pid) { return };
          switch (ingest.messages.get(other)) {
            case (?o) { if (o.groupJid == m.groupJid and o.nativeMessageId == m.nativeMessageId) { return } };
            case null {};
          };
        };
      };
      i += 1;
    };
  };

  // Bounded, resumable reclaim of storage that is no longer needed: chunk confirmations of finished sessions, and (once
  // the legacy backfill is complete) the legacy long-key dedup indexes. At most maxOps removals per call. Each legacy
  // entry is first mirrored into the compact hash index (only when absent) so old rows and messages stay deduplicated.
  // rawRows, messages, sessions, tabs, groups and agg are never touched. done is true when nothing is left to remove.
  public func compactStep(ingest : Types.IngestState, maxOps : Nat) : { done : Bool; removed : Nat } {
    var budget = maxOps;
    var removed = 0;
    for (s in ingest.sessions.values()) {
      if (budget > 0 and s.status == #finished) {
        let n = removeChunksOf(ingest, s.id, budget);
        budget -= n;
        removed += n;
      };
    };
    if (budget > 0 and backfillDone(ingest)) {
      while (budget > 0 and not ingest.rawRowIndex.isEmpty()) {
        switch (ingest.rawRowIndex.minEntry()) {
          case (?(k, rid)) {
            foldRawRow(ingest, rid);
            ingest.rawRowIndex.remove(k);
            budget -= 1;
            removed += 1;
          };
          case null {};
        };
      };
      while (budget > 0 and not ingest.messageIndex.isEmpty()) {
        switch (ingest.messageIndex.minEntry()) {
          case (?(k, pid)) {
            foldLegacyMessage(ingest, pid);
            ingest.messageIndex.remove(k);
            budget -= 1;
            removed += 1;
          };
          case null {};
        };
      };
    };
    let done = not hasFinishedChunks(ingest) and ingest.rawRowIndex.isEmpty() and ingest.messageIndex.isEmpty();
    { done; removed };
  };

  public func summaryStatus(ingest : Types.IngestState) : Types.SummaryStatus {
    {
      backfillDone = backfillDone(ingest);
      legacyMessagesRemaining = remaining(ingest.agg.legacyMessageEnd, ingest.agg.messageCursor);
      legacyRawRowsRemaining = remaining(ingest.agg.legacyRawRowEnd, ingest.agg.rawRowCursor);
      groupsTracked = ingest.groups.size();
      lastSummaryAt = ingest.agg.lastSummaryAt;
    };
  };

  func foldMessage(ingest : Types.IngestState, m : Types.ChatMessage) {
    let agg = ingest.agg;
    let g = groupFor(ingest, m.groupJid);
    if (m.previousVersionId == null) {
      agg.distinctMessages += 1;
      g.distinctCount += 1;
      switch (m.sentAt) {
        case (?v) {
          g.firstAt := lowerOpt(g.firstAt, v);
          g.lastAt := upperOpt(g.lastAt, v);
        };
        case null {};
      };
    } else { agg.editVersions += 1 };
    if (m.isRevoked) { agg.revokedVersions += 1 };
    if (m.missingKeyEvidence) { agg.missingEvidence += 1 };
    if (m.isCurrent and not m.isRevoked) {
      g.currentCount += 1;
      addSender(g, m.sender);
      switch (m.sentAt) {
        case (?v) {
          g.currentFirst := lowerOpt(g.currentFirst, v);
          g.currentLast := upperOpt(g.currentLast, v);
        };
        case null {};
      };
    };
  };

  // Folds legacy messages (ids below agg.legacyMessageEnd) and legacy raw rows of list tabs into the aggregates, at most
  // maxMessages / maxRawRows items per call, advancing agg.messageCursor / agg.rawRowCursor. Returns true when both finished.
  // Idempotent and resumable; never touches records at or above legacyMessageEnd / legacyRawRowEnd.
  public func backfillStep(ingest : Types.IngestState, maxMessages : Nat, maxRawRows : Nat) : Bool {
    let agg = ingest.agg;
    if (agg.messageCursor < agg.legacyMessageEnd) {
      var budget = maxMessages;
      let it = ingest.messages.entriesFrom(agg.messageCursor);
      var going = true;
      while (going and budget > 0) {
        switch (it.next()) {
          case null {
            agg.messageCursor := agg.legacyMessageEnd;
            going := false;
          };
          case (?(id, m)) {
            if (id >= agg.legacyMessageEnd) {
              agg.messageCursor := agg.legacyMessageEnd;
              going := false;
            } else {
              foldMessage(ingest, m);
              agg.messageCursor := id + 1;
              budget -= 1;
            };
          };
        };
      };
    };
    if (agg.rawRowCursor < agg.legacyRawRowEnd) {
      let listCols = Map.empty<Text, Nat>();
      for (t in ingest.tabs.values()) {
        let h = t.columns.map(T.norm);
        if (not T.isChatHeaders(h)) {
          switch (T.findCol(h, T.jidWords, T.jidNot)) {
            case (?c) { listCols.add(t.tab, c) };
            case null {};
          };
        };
      };
      if (listCols.size() == 0) { agg.rawRowCursor := agg.legacyRawRowEnd } else {
        var budget = maxRawRows;
        let it = ingest.rawRows.entriesFrom(agg.rawRowCursor);
        var going = true;
        while (going and budget > 0) {
          switch (it.next()) {
            case null {
              agg.rawRowCursor := agg.legacyRawRowEnd;
              going := false;
            };
            case (?(id, r)) {
              if (id >= agg.legacyRawRowEnd) {
                agg.rawRowCursor := agg.legacyRawRowEnd;
                going := false;
              } else {
                switch (listCols.get(r.tab)) {
                  case (?c) {
                    let jid = T.trimWs(cellAt(r.cells, ?c));
                    if (jid != "") { groupFor(ingest, jid).listed := true };
                  };
                  case null {};
                };
                agg.rawRowCursor := id + 1;
                budget -= 1;
              };
            };
          };
        };
      };
    };
    backfillDone(ingest);
  };

  public type DirIndex = {
    staffByPhone : Map.Map<Text, StaffEntry>;
    membersByPhone : Map.Map<Text, List.List<MemberEntry>>;
    ledgerByKey : Map.Map<Text, LedgerEntry>;
    staffByName : Map.Map<Text, List.List<StaffEntry>>;
    membersByName : Map.Map<Text, List.List<MemberEntry>>;
  };

  // Built once per summary so classification and ledger lookup are map lookups instead of linear scans.
  public func indexDirectory(dir : Directory) : DirIndex {
    let staffByPhone = Map.empty<Text, StaffEntry>();
    let membersByPhone = Map.empty<Text, List.List<MemberEntry>>();
    let ledgerByKey = Map.empty<Text, LedgerEntry>();
    let staffByName = Map.empty<Text, List.List<StaffEntry>>();
    let membersByName = Map.empty<Text, List.List<MemberEntry>>();
    for (e in dir.staff.values()) {
      if (e.phone != "" and not staffByPhone.containsKey(e.phone)) { staffByPhone.add(e.phone, e) };
      let n = T.norm(e.name);
      if (n != "") {
        switch (staffByName.get(n)) {
          case (?l) { l.add(e) };
          case null { staffByName.add(n, List.singleton<StaffEntry>(e)) };
        };
      };
    };
    for (m in dir.members.values()) {
      if (m.phone != "") {
        switch (membersByPhone.get(m.phone)) {
          case (?l) { l.add(m) };
          case null { membersByPhone.add(m.phone, List.singleton<MemberEntry>(m)) };
        };
      };
      let n = T.norm(m.name);
      if (n != "") {
        switch (membersByName.get(n)) {
          case (?l) { l.add(m) };
          case null { membersByName.add(n, List.singleton<MemberEntry>(m)) };
        };
      };
    };
    for (e in dir.ledger.values()) {
      if (not ledgerByKey.containsKey(e.groupKey)) { ledgerByKey.add(e.groupKey, e) };
    };
    { staffByPhone; membersByPhone; ledgerByKey; staffByName; membersByName };
  };

  public func ledgerIndexed(idx : DirIndex, jid : Text) : ?LedgerEntry {
    switch (idx.ledgerByKey.get(jid)) {
      case (?e) { ?e };
      case null { idx.ledgerByKey.get(T.groupRef(jid)) };
    };
  };

  // Same decision rules as classify, using the index.
  public func classifyIndexed(_dir : Directory, idx : DirIndex, groupJid : Text, sender : Text) : Side {
    let pk = T.phoneKey(sender);
    if (pk != "") {
      switch (idx.staffByPhone.get(pk)) {
        case (?e) {
          return #staff({ role = if (e.role == "") { "我方人员" } else { e.role }; authority = e.authority });
        };
        case null {};
      };
      let mine = switch (idx.membersByPhone.get(pk)) {
        case (?l) { l.filter(func m = m.groupKey == "" or m.groupKey == groupJid) };
        case null { List.empty<MemberEntry>() };
      };
      if (mine.size() == 0) { return #unknown };
      let ours = mine.any(func m = oursRole(m.role));
      let cust = mine.any(func m = customerRole(m.role));
      if (ours and not cust) { return #staff({ role = "我方(群成员表)"; authority = false }) };
      if (cust and not ours) { return #customer };
      return #unknown;
    };
    let n = T.norm(sender);
    if (n == "") { return #unknown };
    let staffHits = switch (idx.staffByName.get(n)) {
      case (?l) { l };
      case null { List.empty<StaffEntry>() };
    };
    let memberHits = switch (idx.membersByName.get(n)) {
      case (?l) { l.filter(func m = m.groupKey == "" or m.groupKey == groupJid) };
      case null { List.empty<MemberEntry>() };
    };
    if (staffHits.size() == 1 and memberHits.size() >= 1) {
      let e = staffHits.at(0);
      let phone = e.phone;
      if (phone != "" and memberHits.all(func m = m.phone == phone)) {
        return #staff({ role = if (e.role == "") { "我方人员" } else { e.role }; authority = e.authority });
      };
    };
    #unknown;
  };

  func evaluateIndexed(dir : Directory, idx : DirIndex, g : Types.GroupAgg) : ?Types.UnmatchedGroup {
    let jid = g.jid;
    let matched = ledgerIndexed(idx, jid) != null;
    var unverified = 0;
    for (s in g.senders.keys()) {
      switch (classifyIndexed(dir, idx, jid, s)) {
        case (#unknown) { unverified += 1 };
        case _ {};
      };
    };
    buildUnmatched(dir, jid, matched, unverified, g.currentCount, g.currentFirst, g.currentLast);
  };

  public func existingMarkers(knowledge : Types.KnowledgeState) : Map.Map<Text, Bool> {
    let out = Map.empty<Text, Bool>();
    for (e in knowledge.exceptions.values()) {
      if (e.kind == #missing and e.description.startsWith(#text "待核群[")) {
        switch (e.description.split(#char ']').next()) {
          case (?p) { out.add(p # "]", true) };
          case null {};
        };
      };
    };
    out;
  };

  public func addMissingException(knowledge : Types.KnowledgeState, marker : Text, reason : Text, now : Int) {
    let id = knowledge.counters.nextExceptionId;
    knowledge.counters.nextExceptionId += 1;
    knowledge.exceptions.add(
      id,
      {
        id;
        kind = #missing;
        description = marker # " " # reason;
        sideA = null;
        sideB = null;
        evidenceA = [];
        evidenceB = [];
        blocking = false;
        owner = null;
        resolution = null;
        handled = false;
        createdAt = now;
      },
    );
  };

  // Administrator-triggered cross-file summary, replaces the old per-file registerUnmatchedAfterUpload.
  // Runs a bounded backfillStep first; when backfill is not finished it returns early with backfillDone = false
  // (call again). Otherwise builds the directory once, evaluates every group from the aggregates and registers
  // each unmatched group once as a missing-item exception (only when a ledger tab exists). Safe to repeat: existing
  // "待核群[ref]" exceptions are detected from one pass over knowledge.exceptions. Sets agg.lastSummaryAt.
  public func runCrossFileSummary(ingest : Types.IngestState, knowledge : Types.KnowledgeState, now : Int) : Types.SummaryResult {
    let done = backfillStep(ingest, 4000, 20000);
    if (not done) {
      return {
        backfillDone = false;
        groupsTracked = ingest.groups.size();
        groupsEvaluated = 0;
        unmatchedGroups = 0;
        exceptionsAdded = 0;
        hasLedgerTab = false;
      };
    };
    let dir = buildDirectory(ingest);
    let idx = indexDirectory(dir);
    let markers = existingMarkers(knowledge);
    var evaluated = 0;
    var unmatched = 0;
    var added = 0;
    for (g in ingest.groups.values()) {
      if (g.currentCount > 0) {
        evaluated += 1;
        switch (evaluateIndexed(dir, idx, g)) {
          case (?u) {
            unmatched += 1;
            if (dir.hasLedgerTab) {
              let marker = "待核群[" # u.groupRef # "]";
              if (not markers.containsKey(marker)) {
                addMissingException(knowledge, marker, u.reason, now);
                markers.add(marker, true);
                added += 1;
              };
            };
          };
          case null {};
        };
      };
    };
    ingest.agg.lastSummaryAt := ?now;
    {
      backfillDone = true;
      groupsTracked = ingest.groups.size();
      groupsEvaluated = evaluated;
      unmatchedGroups = unmatched;
      exceptionsAdded = added;
      hasLedgerTab = dir.hasLedgerTab;
    };
  };

  // ------------------------------------------------------------- event drafts

  let eventGapNs : Int = 21_600_000_000_000;
  let maxEventNs : Int = 86_400_000_000_000;
  let quoteIdWords : [Text] = ["id", "编号", "标识", "key", "stanza"];
  let quoteWords : [Text] = ["引用", "quote", "reply", "parent", "回复"];
  let actionWords : [Text] = ["已安排", "已提交", "已处理", "已核实", "已联系", "已通知", "跟进", "核实", "安排", "处理中", "processing", "checking", "arranged", "submitted", "escalat", "forwarded"];
  let riskWords : [Text] = ["退款", "赔偿", "投诉", "报价", "取消", "账单", "refund", "complain", "compensat", "quote", "cancel", "invoice"];

  public type GM = { m : Types.ChatMessage; ts : Int; quoted : ?Text };

  func findGroupJid(ingest : Types.IngestState, ref : Text) : ?Text {
    let seen = Map.empty<Text, Bool>();
    for (m in ingest.messages.values()) {
      if (not seen.containsKey(m.groupJid)) {
        if (T.groupRef(m.groupJid) == ref) { return ?m.groupJid };
        seen.add(m.groupJid, true);
      };
    };
    null;
  };

  public func quoteColOf(ingest : Types.IngestState, tab : Text, cache : Map.Map<Text, ?Nat>) : ?Nat {
    switch (cache.get(tab)) {
      case (?c) { c };
      case null {
        var found : ?Nat = null;
        switch (ingest.tabs.get(tab)) {
          case (?t) {
            var i = 0;
            for (x in t.columns.map(T.norm).values()) {
              if (found == null and T.has(x, quoteWords) and T.has(x, quoteIdWords)) { found := ?i };
              i += 1;
            };
          };
          case null {};
        };
        cache.add(tab, found);
        found;
      };
    };
  };

  // Quoted native message id of a message (from its raw row), when its tab has a quote id column.
  public func quotedOf(ingest : Types.IngestState, m : Types.ChatMessage, cache : Map.Map<Text, ?Nat>) : ?Text {
    switch (ingest.rawRows.get(m.rawRowId)) {
      case (?raw) {
        switch (quoteColOf(ingest, raw.tab, cache)) {
          case (?c) {
            let q = T.trimWs(cellAt(raw.cells, ?c));
            if (q != "") { ?q } else { null };
          };
          case null { null };
        };
      };
      case null { null };
    };
  };

  // Events of one group's time-sorted messages: a quote chain joins a message to the event of the message it
  // quotes; otherwise time proximity (6 h gap, 24 h span) joins it to the previous event.
  public func splitEvents(sorted : [GM]) : [[GM]] {
    let evOfMsg = Map.empty<Text, Nat>();
    let events = List.empty<List.List<GM>>();
    var prevTs : Int = 0;
    var prevEv : Nat = 0;
    var haveEv = false;
    for (g in sorted.values()) {
      var ev : ?Nat = null;
      switch (g.quoted) {
        case (?q) { ev := evOfMsg.get(q) };
        case null {};
      };
      if (ev == null and haveEv) {
        let start = events.at(prevEv).at(0).ts;
        if (g.ts - prevTs <= eventGapNs and g.ts - start <= maxEventNs) { ev := ?prevEv };
      };
      let idx = switch (ev) {
        case (?e) { e };
        case null {
          let created = events.size();
          events.add(List.empty<GM>());
          created;
        };
      };
      events.at(idx).add(g);
      evOfMsg.add(g.m.nativeMessageId, idx);
      prevTs := g.ts;
      prevEv := idx;
      haveEv := true;
    };
    events.values().map(func(l : List.List<GM>) : [GM] = l.toArray()).toArray();
  };

  func bodyLine(m : Types.ChatMessage) : Text {
    let body = T.trimWs(m.body);
    if (body == "") {
      if (m.missingKeyEvidence) { "[媒体消息无正文:关键证据缺失]" } else { "[" # T.maskSensitive(m.messageType) # "]" };
    } else { T.clip(T.maskSensitive(body), 200) };
  };

  func roleLabel(side : Side) : Text {
    switch (side) {
      case (#staff(s)) { "我方-" # T.maskSensitive(s.role) };
      case (#customer) { "客户方" };
      case (#unknown) { "待核实" };
    };
  };

  func appendCapped(list : List.List<Text>, item : Text, cap : Nat) {
    if (list.size() < cap) { list.add(item) };
  };

  public func buildDraft(ingest : Types.IngestState, dir : Directory, idx : ?DirIndex, jid : Text, ref : Text, msgs : [GM], ledger : ?LedgerEntry) : Types.CaseDraft {
    ignore ingest;
    let sides = Map.empty<Text, Side>();
    func sideOf(sender : Text) : Side {
      switch (sides.get(sender)) {
        case (?s) { s };
        case null {
          let s = switch (idx) {
            case (?ix) { classifyIndexed(dir, ix, jid, sender) };
            case null { classify(dir, jid, sender) };
          };
          sides.add(sender, s);
          s;
        };
      };
    };
    let facts = List.empty<Text>();
    let internal = List.empty<Text>();
    let replies = List.empty<Text>();
    let follow = List.empty<Text>();
    let evidence = List.empty<Types.EvidenceRef>();
    let unknownSenders = Map.empty<Text, Bool>();
    var intent = "";
    var intentFound = false;
    var staffReplied = false;
    var longStaffLine = false;
    var lastIsStaff = false;
    var unknownAfterOpener = false;
    var replier : ?Text = null;
    var decisionMaker : ?Text = null;
    var opener : ?Side = null;
    var firstRaw = "";
    var firstLine = "";
    var i = 0;
    for (g in msgs.values()) {
      let side = sideOf(g.m.sender);
      let line = bodyLine(g.m);
      if (i == 0) {
        opener := ?side;
        firstRaw := g.m.body;
        firstLine := line;
      };
      if (evidence.size() < 30) { evidence.add({ groupRef = ref; messageId = g.m.nativeMessageId }) };
      switch (side) {
        case (#customer) {
          lastIsStaff := false;
          if (not intentFound) {
            intent := line;
            intentFound := true;
          } else if (staffReplied) { appendCapped(follow, line, 3) } else { appendCapped(facts, line, 8) };
        };
        case (#staff(s)) {
          lastIsStaff := true;
          staffReplied := true;
          follow.clear();
          if (replier == null) { replier := ?s.role };
          if (s.authority and decisionMaker == null) { decisionMaker := ?s.role };
          if (line.size() >= 40) { longStaffLine := true };
          appendCapped(replies, line, 6);
          if (T.has(line.toLower(), actionWords)) { appendCapped(internal, line, 6) };
        };
        case (#unknown) {
          lastIsStaff := false;
          unknownSenders.add(g.m.sender, true);
          if (i > 0) { unknownAfterOpener := true };
          appendCapped(facts, "[发言人待核实] " # line, 8);
        };
      };
      i += 1;
    };
    if (not intentFound) { intent := "[发言人待核实] " # firstLine };

    let unverified = unknownSenders.size();
    let status : Types.CaseStatus = if (not intentFound or unverified > 0) { #unverified } else if (not staffReplied) {
      if (msgs.size() == 1) { #unanswered } else { #unverified };
    } else if (lastIsStaff) { if (longStaffLine) { #substantiveReply } else { #acknowledged } } else { #unverified };

    let ownerText : Text = switch (ledger) {
      case (?l) { if (l.owner == "") { "待核实" } else { T.maskSensitive(l.owner) } };
      case null { "待核实" };
    };
    let customerName : Text = switch (ledger) {
      case (?l) { if (l.customer == "") { ref } else { T.maskSensitive(l.customer) } };
      case null { ref };
    };
    let openerRole : Text = switch (opener) { case (?s) { roleLabel(s) }; case null { "待核实" } };
    let replierRole : ?Text = switch (replier) {
      case (?r) { ?("我方-" # T.maskSensitive(r)) };
      case null { if (unknownAfterOpener) { ?"待核实" } else { null } };
    };
    let decisionRole : Text = switch (decisionMaker) {
      case (?r) { "我方-" # T.maskSensitive(r) };
      case null { "待核实" };
    };

    let allText = intent # " " # facts.values().join(" ");
    let risk : Types.RiskLevel = if (T.has(allText.toLower(), riskWords)) { #high } else { #medium };
    let startTs = msgs[0].ts;
    let endTs = msgs[msgs.size() - 1].ts;
    var filled = 1;
    if (facts.size() > 0) { filled += 1 };
    if (internal.size() > 0) { filled += 1 };
    if (replies.size() > 0) { filled += 1 };
    if (follow.size() > 0) { filled += 1 };

    let notes = List.empty<Text>();
    if (unverified > 0) { notes.add(unverified.toText() # " 位发言人角色待核实(未在我方人员表/群成员表中唯一匹配),未做猜测") };
    if (ledger == null) { notes.add("客户台账未匹配该群,客户与默认归属待核实") };
    notes.add("状态按保守规则判定:聊天记录不能证明闭环,默认待核实;请审核员确认");
    notes.add("内部动作仅取我方发言中含处理/核实/安排等字样的消息,请核对");

    {
      input = {
        customerKey = customerName;
        topic = "待分类:" # T.clip(intent, 24);
        risk;
        language = if (T.containsCjk(firstRaw)) { "zh" } else { "en" };
        startTime = startTs;
        endTime = ?endTs;
        customerIntent = intent;
        knownFacts = facts.toArray();
        roles = {
          speakerRole = ?openerRole;
          itemOwner = ?ownerText;
          customerFacingReplier = replierRole;
          authorisedDecisionMaker = ?decisionRole;
        };
        internalActions = internal.toArray();
        replyPoints = replies.toArray();
        outcome = if (follow.size() > 0) { "后续:" # follow.values().join(" / ") } else { "待核实:未见客户后续反馈" };
        closureEvidence = null;
        evidence = evidence.toArray();
        tags = if (ledger == null) { ["草稿", "客户未匹配"] } else { ["草稿"] };
        customerScope = customerName;
        status;
        scores = { completeness = filled * 20; evidence = Nat.min(100, evidence.size() * 20); reuse = 0 };
      };
      groupRef = ref;
      messageCount = msgs.size();
      unverifiedSenders = unverified;
      notes = notes.toArray();
    };
  };

  // Builds reviewer-editable, de-identified case drafts for one group from deduplicated, non-revoked native messages.
  public func suggestDrafts(
    ingest : Types.IngestState,
    knowledge : Types.KnowledgeState,
    ref : Text,
    startTime : ?Int,
    limit : Nat,
    now : Int,
  ) : Result.Result<Types.DraftSuggestions, Types.ApiError> {
    let ?jid = findGroupJid(ingest, ref) else return #err(#notFound);
    let dir = buildDirectory(ingest);
    let ledger = ledgerFor(dir, jid);

    let quoteCache = Map.empty<Text, ?Nat>();
    let timed = List.empty<GM>();
    var skipped = 0;
    for (m in ingest.messages.values()) {
      if (m.groupJid == jid and m.isCurrent and not m.isRevoked) {
        switch (m.sentAt) {
          case (?ts) {
            var quoted : ?Text = null;
            switch (ingest.rawRows.get(m.rawRowId)) {
              case (?raw) {
                switch (quoteColOf(ingest, raw.tab, quoteCache)) {
                  case (?c) {
                    let q = T.trimWs(cellAt(raw.cells, ?c));
                    if (q != "") { quoted := ?q };
                  };
                  case null {};
                };
              };
              case null {};
            };
            timed.add({ m; ts; quoted });
          };
          case null { skipped += 1 };
        };
      };
    };
    let sorted = timed.toArray().sort(func (a, b) = Int.compare(a.ts, b.ts));
    let events = splitEvents(sorted);

    let cap = if (limit == 0) { 10 } else { Nat.min(limit, 50) };
    let drafts = List.empty<Types.CaseDraft>();
    var total = 0;
    for (msgs in events.values()) {
      let startsOk = switch (startTime) {
        case (?s) { msgs.size() > 0 and msgs[0].ts >= s };
        case null { true };
      };
      if (startsOk and msgs.size() > 0) {
        total += 1;
        if (drafts.size() < cap) { drafts.add(buildDraft(ingest, dir, null, jid, ref, msgs, ledger)) };
      };
    };

    // Unmatched group reaches the pending verification list (idempotent).
    let aggs = groupAggregates(ingest);
    var onPending = false;
    switch (aggs.get(jid)) {
      case (?g) {
        switch (evaluateGroup(dir, jid, g)) {
          case (?u) {
            ignore registerUnmatched(knowledge, [u], now);
            onPending := true;
          };
          case null {};
        };
      };
      case null {};
    };

    #ok({
      groupRef = ref;
      customerMatched = ledger != null;
      customerName = switch (ledger) {
        case (?l) { if (l.customer == "") { null } else { ?T.maskSensitive(l.customer) } };
        case null { null };
      };
      defaultOwner = switch (ledger) {
        case (?l) { if (l.owner == "") { null } else { ?T.maskSensitive(l.owner) } };
        case null { null };
      };
      drafts = drafts.toArray();
      totalEvents = total;
      skippedNoTime = skipped;
      onPendingList = onPending;
    });
  };
};
