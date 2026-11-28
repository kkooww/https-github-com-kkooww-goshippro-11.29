import List "mo:core/List";
import Int "mo:core/Int";
import Nat "mo:core/Nat";
import Nat8 "mo:core/Nat8";
import Nat32 "mo:core/Nat32";
import Char "mo:core/Char";
import Blob "mo:core/Blob";
import Result "mo:core/Result";
import Text "mo:core/Text";
import Sha256 "mo:sha2/Sha256";
import Http "mo:caffeineai-http-endpoints/Http";
import AccessControl "mo:caffeineai-authorization/access-control";
import UserApproval "mo:caffeineai-user-approval/approval";
import Types "../types/common";
import T "ingest-text";
import Knowledge "knowledge";

// Plugin domain: group-name -> customer mappings, imported plugin feedback logs and knowledge-pack export records.
module {
  public let maxNameLen : Nat = 200;
  public let maxTextLen : Nat = 4000;
  public let maxNoteLen : Nat = 1000;
  public let maxImportRows : Nat = 2000;
  public let maxFeedbackBatch : Nat = 500;
  public let maxOptionIds : Nat = 20000;
  public let maxPackExports : Nat = 20;

  // ------------------------------------------------------------ text helpers

  // Trims, and collapses every run of whitespace into one space.
  public func collapseSpaces(t : Text) : Text {
    let out = List.empty<Char>();
    var pendingSpace = false;
    for (c in t.chars()) {
      if (c.isWhitespace() or c == '\u{00A0}') {
        pendingSpace := out.size() > 0;
      } else {
        if (pendingSpace) {
          out.add(' ');
          pendingSpace := false;
        };
        out.add(c);
      };
    };
    Text.fromIter(out.values());
  };

  public func capText(t : Text, maxLen : Nat) : Text {
    let cs = t.toArray();
    if (cs.size() <= maxLen) { t } else { Text.fromIter(cs.sliceToArray(0, maxLen).values()) };
  };

  // Masks phones, JIDs and amounts, then caps the length. The input is cut first so a huge text stays cheap;
  // the slack keeps a number at the cut from leaving a partial digit run inside the final cap.
  func maskCap(t : Text, maxLen : Nat) : Text {
    capText(T.maskText(capText(t, maxLen + 100)), maxLen);
  };

  // ------------------------------------------------------------ group mappings

  func insertMapping(state : Types.PluginState, name : Text, customer : Text, customerKey : ?Text, now : Types.Timestamp) : Types.GroupMapping {
    let id = state.counters.nextGroupMappingId;
    state.counters.nextGroupMappingId += 1;
    let m : Types.GroupMapping = { id; groupName = name; customerName = customer; customerKey; updatedAt = now };
    state.groupMappings.add(id, m);
    state.groupNameIndex.add(name.toLower(), id);
    m;
  };

  // Manual edits always mark the mapping as #manual, so the pipeline never overwrites it afterwards.
  public func upsertMapping(state : Types.PluginState, sync : Types.PluginSyncState, input : Types.GroupMappingInput, now : Types.Timestamp) : Result.Result<Types.GroupMapping, Types.ApiError> {
    let res = upsertMappingRaw(state, input, now);
    switch (res) {
      case (#ok(m)) {
        sync.mappingSources.add(m.id, #manual);
        touchPack(sync, now);
      };
      case (#err(_)) {};
    };
    res;
  };

  func upsertMappingRaw(state : Types.PluginState, input : Types.GroupMappingInput, now : Types.Timestamp) : Result.Result<Types.GroupMapping, Types.ApiError> {
    let name = collapseSpaces(input.groupName);
    let customer = collapseSpaces(input.customerName);
    if (name == "") { return #err(#invalid("群名不能为空")) };
    if (customer == "") { return #err(#invalid("客户名不能为空")) };
    if (name.size() > maxNameLen or customer.size() > maxNameLen) {
      return #err(#invalid("群名或客户名过长(最多 200 个字符)"));
    };
    let customerKey : ?Text = switch (input.customerKey) {
      case (?k) {
        let kk = collapseSpaces(k);
        if (kk == "") { null } else { ?capText(kk, maxNameLen) };
      };
      case null { null };
    };
    let key = name.toLower();
    switch (input.id) {
      case null {
        if (state.groupNameIndex.containsKey(key)) {
          return #err(#conflict("群名「" # name # "」已有对应客户(忽略大小写和多余空格),请修改原记录"));
        };
        #ok(insertMapping(state, name, customer, customerKey, now));
      };
      case (?id) {
        let ?old = state.groupMappings.get(id) else return #err(#notFound);
        switch (state.groupNameIndex.get(key)) {
          case (?other) {
            if (other != id) {
              return #err(#conflict("群名「" # name # "」已被另一条对应关系使用(忽略大小写和多余空格)"));
            };
          };
          case null {};
        };
        let oldKey = old.groupName.toLower();
        if (oldKey != key) { state.groupNameIndex.remove(oldKey) };
        state.groupNameIndex.add(key, id);
        let m : Types.GroupMapping = { id; groupName = name; customerName = customer; customerKey; updatedAt = now };
        state.groupMappings.add(id, m);
        #ok(m);
      };
    };
  };

  public func deleteMapping(state : Types.PluginState, sync : Types.PluginSyncState, id : Nat, now : Types.Timestamp) : Bool {
    switch (state.groupMappings.get(id)) {
      case (?old) {
        state.groupNameIndex.remove(old.groupName.toLower());
        state.groupMappings.remove(id);
        sync.mappingSources.remove(id);
        sync.mappingGroupRefs.remove(id);
        touchPack(sync, now);
        true;
      };
      case null { false };
    };
  };

  public func sourceOf(sync : Types.PluginSyncState, id : Nat) : Types.MappingSource {
    sync.mappingSources.get(id) ?? #manual;
  };

  public func mappingView(sync : Types.PluginSyncState, m : Types.GroupMapping) : Types.GroupMappingView {
    { mapping = m; source = sourceOf(sync, m.id); groupRef = sync.mappingGroupRefs.get(m.id) };
  };

  public func listMappingViews(state : Types.PluginState, sync : Types.PluginSyncState, offset : Nat, limit : Nat) : Types.Page<Types.GroupMappingView> {
    let page = Knowledge.paginate(Knowledge.valuesOf(state.groupMappings), offset, limit);
    { items = page.items.map(func m = mappingView(sync, m)); total = page.total; nextOffset = page.nextOffset };
  };

  public type AutoMappingResult = { #added : Nat; #updated : Nat; #kept : Nat; #invalid };

  // Pipeline helper: adds or refreshes an automatically derived mapping. A mapping that a member entered
  // or edited (#manual, or any mapping without a recorded source) is never overwritten; at most its
  // missing group reference is filled in so reply options can be linked to it.
  public func addAutoMapping(
    state : Types.PluginState,
    sync : Types.PluginSyncState,
    groupName : Text,
    customerName : Text,
    customerKey : ?Text,
    groupRef : ?Text,
    now : Types.Timestamp,
  ) : AutoMappingResult {
    let name = collapseSpaces(groupName);
    let customer = collapseSpaces(customerName);
    if (name == "" or customer == "" or name.size() > maxNameLen or customer.size() > maxNameLen) {
      return #invalid;
    };
    let key : ?Text = switch (customerKey) {
      case (?k) {
        let kk = collapseSpaces(k);
        if (kk == "") { null } else { ?capText(kk, maxNameLen) };
      };
      case null { null };
    };
    func setRefIfMissing(id : Nat) {
      switch (groupRef) {
        case (?r) {
          if (sync.mappingGroupRefs.get(id) == null) {
            sync.mappingGroupRefs.add(id, r);
            touchPack(sync, now);
          };
        };
        case null {};
      };
    };
    switch (state.groupNameIndex.get(name.toLower())) {
      case (?id) {
        let ?m = state.groupMappings.get(id) else return #invalid;
        switch (sourceOf(sync, id)) {
          case (#manual) {
            setRefIfMissing(id);
            #kept(id);
          };
          case (#auto) {
            switch (groupRef) {
              case (?r) {
                if (sync.mappingGroupRefs.get(id) != ?r) {
                  sync.mappingGroupRefs.add(id, r);
                  touchPack(sync, now);
                };
              };
              case null {};
            };
            if (m.customerName == customer and m.customerKey == key) { #kept(id) } else {
              state.groupMappings.add(id, { m with customerName = customer; customerKey = key; updatedAt = now });
              touchPack(sync, now);
              #updated(id);
            };
          };
        };
      };
      case null {
        let m = insertMapping(state, name, customer, key, now);
        sync.mappingSources.add(m.id, #auto);
        switch (groupRef) {
          case (?r) { sync.mappingGroupRefs.add(m.id, r) };
          case null {};
        };
        touchPack(sync, now);
        #added(m.id);
      };
    };
  };

  public func importMappings(state : Types.PluginState, sync : Types.PluginSyncState, rows : [Types.GroupMappingRow], now : Types.Timestamp) : Types.GroupMappingImportResult {
    let res = importMappingsRaw(state, sync, rows, now);
    if (res.added + res.updated > 0) { touchPack(sync, now) };
    res;
  };

  func importMappingsRaw(state : Types.PluginState, sync : Types.PluginSyncState, rows : [Types.GroupMappingRow], now : Types.Timestamp) : Types.GroupMappingImportResult {
    var added = 0;
    var updated = 0;
    var skipped = 0;
    for (row in rows.values()) {
      let name = collapseSpaces(row.groupName);
      let customer = collapseSpaces(row.customerName);
      if (name == "" or customer == "" or name.size() > maxNameLen or customer.size() > maxNameLen) {
        skipped += 1;
      } else {
        switch (state.groupNameIndex.get(name.toLower())) {
          case (?id) {
            switch (state.groupMappings.get(id)) {
              case (?m) {
                if (m.customerName == customer) { skipped += 1 } else {
                  // A different customer: the old customer key no longer applies.
                  state.groupMappings.add(id, { m with customerName = customer; customerKey = null; updatedAt = now });
                  sync.mappingSources.add(id, #manual);
                  updated += 1;
                };
              };
              case null { skipped += 1 };
            };
          };
          case null {
            let m = insertMapping(state, name, customer, null, now);
            sync.mappingSources.add(m.id, #manual);
            added += 1;
          };
        };
      };
    };
    { added; updated; skipped };
  };

  // ------------------------------------------------------------ feedback records

  public func importFeedback(state : Types.PluginState, records : [Types.FeedbackInput], now : Types.Timestamp) : Types.FeedbackImportResult {
    var added = 0;
    var skipped = 0;
    for (r in records.values()) {
      let id = T.trimWs(r.id);
      if (id == "" or id.size() > maxNameLen or state.feedback.containsKey(id)) { skipped += 1 } else {
        let rec : Types.FeedbackRecord = {
          id;
          importedAt = now;
          occurredAt = r.occurredAt;
          groupName = maskCap(r.groupName, maxNameLen);
          scenarioId = capText(T.trimWs(r.scenarioId), maxNameLen);
          topic = capText(T.trimWs(r.topic), maxNameLen);
          suggestionId = capText(T.trimWs(r.suggestionId), maxNameLen);
          suggestionText = maskCap(r.suggestionText, maxTextLen);
          finalText = maskCap(r.finalText, maxTextLen);
          reviewState = #pending;
          reviewerNote = null;
        };
        state.feedback.add(id, rec);
        added += 1;
      };
    };
    { added; skipped };
  };

  // Newest first (by occurredAt), optionally filtered by review state.
  public func listFeedback(state : Types.PluginState, offset : Nat, limit : Nat, filter : ?Types.FeedbackReviewState) : Types.Page<Types.FeedbackRecord> {
    let items = List.empty<Types.FeedbackRecord>();
    for (r in state.feedback.values()) {
      let keep = switch (filter) {
        case (?f) { f == r.reviewState };
        case null { true };
      };
      if (keep) { items.add(r) };
    };
    let sorted = items.toArray().sort(
      func(a, b) {
        let c = Int.compare(b.occurredAt, a.occurredAt);
        if (c == #equal) { Text.compare(a.id, b.id) } else { c };
      }
    );
    Knowledge.paginate(sorted, offset, limit);
  };

  public func reviewFeedback(state : Types.PluginState, id : Text, newState : Types.FeedbackReviewState, note : ?Text) : Result.Result<Types.FeedbackRecord, Types.ApiError> {
    let ?old = state.feedback.get(id) else return #err(#notFound);
    let reviewerNote = switch (note) {
      case (?n) {
        let masked = maskCap(n, maxNoteLen);
        if (masked == "") { old.reviewerNote } else { ?masked };
      };
      case null { old.reviewerNote };
    };
    let updated : Types.FeedbackRecord = { old with reviewState = newState; reviewerNote };
    state.feedback.add(id, updated);
    #ok(updated);
  };

  // ------------------------------------------------------------ pack exports

  public func recordPackExport(
    state : Types.PluginState,
    caller : Principal,
    version : Text,
    generatedAt : Types.Timestamp,
    approvedOptionIds : [Text],
  ) : Result.Result<Types.PackExportMeta, Types.ApiError> {
    let ver = collapseSpaces(version);
    if (ver == "" or ver.size() > 100) { return #err(#invalid("版本号不能为空且不超过 100 个字符")) };
    if (approvedOptionIds.size() > maxOptionIds) { return #err(#invalid("已批准方案数量过多")) };
    for (oid in approvedOptionIds.values()) {
      if (oid.size() > maxNameLen) { return #err(#invalid("方案编号过长")) };
    };
    let id = state.counters.nextPackExportId;
    state.counters.nextPackExportId += 1;
    let meta : Types.PackExportMeta = { id; version = ver; generatedAt; exportedBy = caller; approvedOptionIds };
    state.packExports.add(id, meta);
    // Keep only the most recent exports.
    if (state.packExports.size() > maxPackExports) {
      var oldest : ?Nat = null;
      for (k in state.packExports.keys()) {
        if (oldest == null) { oldest := ?k };
      };
      switch (oldest) {
        case (?k) { state.packExports.remove(k) };
        case null {};
      };
    };
    #ok(meta);
  };

  public func lastPackExport(state : Types.PluginState) : ?Types.PackExportMeta {
    var latest : ?Types.PackExportMeta = null;
    for (m in state.packExports.values()) { latest := ?m };
    latest;
  };

  // ------------------------------------------------------------ plugin access keys

  public let maxKeysPerOwner : Nat = 20;
  public let secretBytes : Nat = 24;

  public func hashSecret(secret : Text) : Blob {
    Sha256.fromBlob(secret.encodeUtf8());
  };

  let hexDigits : [Char] = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f'];

  public func toHex(bytes : [Nat8]) : Text {
    var out = "";
    for (b in bytes.values()) {
      let n = b.toNat();
      out := out # Text.fromChar(hexDigits[n / 16]) # Text.fromChar(hexDigits[n % 16]);
    };
    out;
  };

  // Secret text for random bytes, e.g. "pk_3f9a..."; the bytes come from the management canister's raw_rand.
  public func secretFromBytes(bytes : [Nat8]) : Text { "pk_" # toHex(bytes) };

  public func keyView(k : Types.PluginAccessKey) : Types.PluginAccessKeyView {
    { id = k.id; name = k.name; hint = k.hint; createdAt = k.createdAt; revoked = k.revokedAt != null };
  };

  func activeKeyCount(sync : Types.PluginSyncState, owner : Principal) : Nat {
    var n = 0;
    for (k in sync.keys.values()) {
      if (k.owner == owner and k.revokedAt == null) { n += 1 };
    };
    n;
  };

  public func normalizeKeyName(name : Text) : Text {
    let n = collapseSpaces(name);
    if (n == "") { "插件密钥" } else { capText(n, 50) };
  };

  public func canCreateKey(sync : Types.PluginSyncState, owner : Principal) : Bool {
    activeKeyCount(sync, owner) < maxKeysPerOwner;
  };

  // Stores only the hash and the last 4 characters; the secret is returned once to the caller.
  public func createKey(sync : Types.PluginSyncState, owner : Principal, name : Text, secret : Text, now : Types.Timestamp) : Result.Result<Types.PluginAccessKeyCreated, Types.ApiError> {
    if (not canCreateKey(sync, owner)) {
      return #err(#invalid("每人最多 20 个有效密钥,请先撤销不用的密钥"));
    };
    let hash = hashSecret(secret);
    if (sync.keyByHash.containsKey(hash)) { return #err(#conflict("密钥生成冲突,请重试")) };
    let chars = secret.toArray();
    let hintStart : Nat = if (chars.size() > 4) { chars.size() - 4 } else { 0 };
    let hint = Text.fromIter(chars.sliceToArray(hintStart, chars.size()).values());
    let id = sync.counters.nextKeyId;
    sync.counters.nextKeyId += 1;
    let k : Types.PluginAccessKey = {
      id;
      owner;
      name = normalizeKeyName(name);
      keyHash = hash;
      hint;
      createdAt = now;
      revokedAt = null;
    };
    sync.keys.add(id, k);
    sync.keyByHash.add(hash, id);
    #ok({ key = keyView(k); secret });
  };

  // Newest first.
  public func listKeys(sync : Types.PluginSyncState, owner : Principal) : [Types.PluginAccessKeyView] {
    let out = List.empty<Types.PluginAccessKeyView>();
    for (k in sync.keys.values()) {
      if (k.owner == owner) { out.add(keyView(k)) };
    };
    out.toArray().sort(func(a, b) = Nat.compare(b.id, a.id));
  };

  public func revokeKey(sync : Types.PluginSyncState, owner : Principal, id : Nat, now : Types.Timestamp) : Result.Result<(), Types.ApiError> {
    let ?k = sync.keys.get(id) else return #err(#notFound);
    if (k.owner != owner) { return #err(#notFound) };
    if (k.revokedAt == null) {
      sync.keys.add(id, { k with revokedAt = ?now });
    };
    sync.keyByHash.remove(k.keyHash);
    #ok(());
  };

  // Returns the key record for a presented secret; null for missing, wrong or revoked keys.
  public func validateKey(sync : Types.PluginSyncState, presented : Text) : ?Types.PluginAccessKey {
    let secret = presented.trim(#char ' ');
    if (secret == "" or secret.size() > 200) { return null };
    let ?id = sync.keyByHash.get(hashSecret(secret)) else return null;
    let ?k = sync.keys.get(id) else return null;
    if (k.revokedAt != null) { return null };
    ?k;
  };

  // A valid key whose owner is still an administrator or approved member.
  public func authorizeKey(ac : AccessControl.AccessControlState, ap : UserApproval.UserApprovalState, sync : Types.PluginSyncState, presented : Text) : Bool {
    switch (validateKey(sync, presented)) {
      case (?k) { Knowledge.isMember(ac, ap, k.owner) };
      case null { false };
    };
  };

  // ------------------------------------------------------------ knowledge pack

  public let maxPackOptions : Nat = 1500;
  public let maxPackText : Nat = 1500;

  public func touchPack(sync : Types.PluginSyncState, now : Types.Timestamp) {
    sync.packVersion += 1;
    sync.packUpdatedAt := ?now;
  };

  public func escalateTitle(t : Types.EscalateTopic) : Text {
    switch (t) {
      case (#quote) { "报价" };
      case (#refund) { "退款" };
      case (#compensation) { "赔偿" };
      case (#billingDispute) { "账单争议" };
      case (#paymentOrCredit) { "付款或授信" };
      case (#cancellationOrInterception) { "取消或拦截" };
      case (#majorComplaint) { "重大投诉" };
      case (#stockOrArrivalCommitment) { "库存或到货承诺" };
      case (#policyException) { "政策例外" };
      case (#privacyRisk) { "隐私风险" };
    };
  };

  public func escalateTopicKey(t : Types.EscalateTopic) : Text {
    switch (t) {
      case (#quote) { "quote" };
      case (#refund) { "refund" };
      case (#compensation) { "compensation" };
      case (#billingDispute) { "billingDispute" };
      case (#paymentOrCredit) { "paymentOrCredit" };
      case (#cancellationOrInterception) { "cancellationOrInterception" };
      case (#majorComplaint) { "majorComplaint" };
      case (#stockOrArrivalCommitment) { "stockOrArrivalCommitment" };
      case (#policyException) { "policyException" };
      case (#privacyRisk) { "privacyRisk" };
    };
  };

  public func escalateKeywords(t : Types.EscalateTopic) : [Text] {
    switch (t) {
      case (#quote) { ["报价", "多少钱", "价格", "运费多少", "折扣", "优惠价", "quote", "quotation", "price", "how much", "rate card", "discount"] };
      case (#refund) { ["退款", "退钱", "退还", "退费", "refund", "money back", "reimburse"] };
      case (#compensation) { ["赔偿", "赔付", "理赔", "索赔", "补偿", "compensation", "compensate", "claim", "indemnity"] };
      case (#billingDispute) { ["账单有误", "账单争议", "多收费", "多收了", "重复收费", "对账", "发票有误", "billing dispute", "overcharged", "double charged", "wrong invoice", "incorrect bill"] };
      case (#paymentOrCredit) { ["付款", "欠款", "账期", "授信", "信用额度", "充值", "余额不足", "payment", "credit limit", "credit line", "overdue", "top up", "wire transfer"] };
      case (#cancellationOrInterception) { ["取消订单", "取消发货", "拦截", "截停", "撤回订单", "退回发件人", "cancel", "cancellation", "intercept", "stop shipment", "return to sender"] };
      case (#majorComplaint) { ["投诉", "举报", "太差了", "非常不满", "律师", "起诉", "complaint", "complain", "unacceptable", "lawyer", "legal action", "sue"] };
      case (#stockOrArrivalCommitment) { ["什么时候到", "几号到", "能否保证到", "保证送达", "有没有货", "有库存吗", "库存", "何时到货", "when will it arrive", "guarantee delivery", "in stock", "stock available", "eta", "delivery date"] };
      case (#policyException) { ["例外", "特批", "特殊处理", "破例", "免除", "豁免", "exception", "special approval", "waive", "make an exception"] };
      case (#privacyRisk) { ["隐私", "泄露", "个人信息", "收件人信息", "身份证", "护照", "privacy", "data leak", "personal information", "passport", "id card"] };
    };
  };

  public func mustEscalateList() : [Types.PackEscalation] {
    Knowledge.escalateTopics().map(func t = { topic = t; titleZh = escalateTitle(t); keywords = escalateKeywords(t) });
  };

  // Approved, not expired, not escalate and not privacy-flagged.
  public func isPackable(o : Types.ReplyOption, now : Types.Timestamp) : Bool {
    if (o.status != #approved or o.escalate or o.privacyFlagged) { return false };
    switch (o.expiresAt) {
      case (?e) { now < e };
      case null { true };
    };
  };

  func optTimeText(t : ?Types.Timestamp) : Text {
    switch (t) { case (?v) { v.toText() }; case null { "-" } };
  };

  // Pure pack builder. All free text is masked (phones, JIDs, amounts) and capped; raw evidence is never included.
  // The version changes whenever the pack content changes: "v<counter>-<content hash>".
  public func buildPack(state : Types.PluginState, replies : Types.ReplyState, sync : Types.PluginSyncState, now : Types.Timestamp) : Types.PluginPack {
    let options = List.empty<Types.PackOption>();
    var signature = "";
    for (o in replies.options.values()) {
      if (options.size() < maxPackOptions and isPackable(o, now)) {
        let draft = maskCap(o.draftText, maxPackText);
        if (T.trimWs(draft) != "") {
          options.add({
            id = o.id;
            groupRef = o.groupRef;
            topic = maskCap(o.topic, maxNameLen);
            scenario = maskCap(o.scenario, maxNameLen);
            language = capText(o.language, 50);
            draftText = draft;
            rationaleZh = maskCap(o.rationaleZh, maxPackText);
            basisSummary = maskCap(o.basisSummary, maxPackText);
            expiresAt = o.expiresAt;
          });
          signature := signature # "o" # o.id.toText() # ":" # optTimeText(o.reviewedAt) # ":" # optTimeText(o.expiresAt) # ":" # draft.size().toText() # ";";
        };
      };
    };
    let groups = List.empty<Types.PackGroup>();
    for (m in state.groupMappings.values()) {
      let groupRef = sync.mappingGroupRefs.get(m.id);
      groups.add({ groupName = m.groupName; customerName = m.customerName; customerKey = m.customerKey; groupRef });
      signature := signature # "g" # m.id.toText() # ":" # m.updatedAt.toText() # ":" # (groupRef ?? "") # ";";
    };
    let digest = hashSecret(signature).toArray().sliceToArray(0, 4);
    {
      version = "v" # sync.packVersion.toText() # "-" # toHex(digest);
      generatedAt = now;
      options = options.toArray();
      groups = groups.toArray();
      mustEscalate = mustEscalateList();
    };
  };

  // ------------------------------------------------------------ pack JSON + HTTP

  public func jsonString(t : Text) : Text {
    var out = "\"";
    for (c in t.chars()) {
      let n = c.toNat32();
      out := out # (
        if (c == '\"') { "\\\"" } else if (c == '\\') { "\\\\" } else if (c == '\n') { "\\n" } else if (c == '\r') { "\\r" } else if (c == '\t') { "\\t" } else if (n < 0x20) {
          let v = n.toNat();
          "\\u00" # Text.fromChar(hexDigits[v / 16]) # Text.fromChar(hexDigits[v % 16]);
        } else { Text.fromChar(c) }
      );
    };
    out # "\"";
  };

  func jsonOptText(t : ?Text) : Text {
    switch (t) { case (?v) { jsonString(v) }; case null { "null" } };
  };

  // Nanoseconds -> integer milliseconds (safe as a JavaScript number).
  func msText(t : Types.Timestamp) : Text { (t / 1_000_000).toText() };

  func jsonOptMs(t : ?Types.Timestamp) : Text {
    switch (t) { case (?v) { msText(v) }; case null { "null" } };
  };

  func jsonArray(items : [Text]) : Text { "[" # items.values().join(",") # "]" };

  // JSON shape: { version, generatedAtMs, options:[{id, groupRef, topic, scenario, language, draftText,
  // rationaleZh, basisSummary, expiresAtMs}], groups:[{groupName, customerName, customerKey, groupRef}],
  // mustEscalate:[{topic, titleZh, keywords}] }. Times are Unix milliseconds; absent values are null.
  public func packJson(pack : Types.PluginPack) : Text {
    let opts = pack.options.map(
      func o = "{\"id\":" # o.id.toText()
      # ",\"groupRef\":" # jsonString(o.groupRef)
      # ",\"topic\":" # jsonString(o.topic)
      # ",\"scenario\":" # jsonString(o.scenario)
      # ",\"language\":" # jsonString(o.language)
      # ",\"draftText\":" # jsonString(o.draftText)
      # ",\"rationaleZh\":" # jsonString(o.rationaleZh)
      # ",\"basisSummary\":" # jsonString(o.basisSummary)
      # ",\"expiresAtMs\":" # jsonOptMs(o.expiresAt) # "}"
    );
    let groups = pack.groups.map(
      func g = "{\"groupName\":" # jsonString(g.groupName)
      # ",\"customerName\":" # jsonString(g.customerName)
      # ",\"customerKey\":" # jsonOptText(g.customerKey)
      # ",\"groupRef\":" # jsonOptText(g.groupRef) # "}"
    );
    let esc = pack.mustEscalate.map(
      func e = "{\"topic\":" # jsonString(escalateTopicKey(e.topic))
      # ",\"titleZh\":" # jsonString(e.titleZh)
      # ",\"keywords\":" # jsonArray(e.keywords.map(jsonString)) # "}"
    );
    "{\"version\":" # jsonString(pack.version)
    # ",\"generatedAtMs\":" # msText(pack.generatedAt)
    # ",\"options\":" # jsonArray(opts)
    # ",\"groups\":" # jsonArray(groups)
    # ",\"mustEscalate\":" # jsonArray(esc) # "}";
  };

  public let packPath : Text = "/plugin/pack";

  let corsHeaders : [Http.HeaderField] = [
    ("access-control-allow-origin", "*"),
    ("access-control-allow-methods", "GET, OPTIONS"),
    ("access-control-allow-headers", "x-plugin-key, content-type"),
    ("access-control-max-age", "600"),
    ("cache-control", "no-store"),
  ];

  func jsonResponse(status : Nat16, body : Text) : Http.Response {
    {
      status_code = status;
      headers = [("content-type", "application/json; charset=utf-8")].concat(corsHeaders);
      body = body.encodeUtf8();
      streaming_strategy = null;
      upgrade = null;
    };
  };

  public func isPackRequest(req : Http.Request) : Bool {
    let p = Http.path(req.url);
    p == packPath or p == packPath # "/";
  };

  // Key from the `x-plugin-key` header, else from the `key` query parameter.
  public func presentedKey(req : Http.Request) : ?Text {
    switch (Http.header(req, "x-plugin-key")) {
      case (?k) { if (T.trimWs(k) != "") { return ?k } };
      case null {};
    };
    let parts = req.url.split(#char '?');
    ignore parts.next();
    let ?q = parts.next() else return null;
    for (pair in q.split(#char '&')) {
      switch (pair.stripStart(#text "key=")) {
        case (?v) { if (v != "") { return ?v } };
        case null {};
      };
    };
    null;
  };

  // Full handler for GET /plugin/pack. Returns null for other paths so the caller can answer 404.
  // OPTIONS -> 204 (CORS preflight); GET/HEAD with a valid key -> 200 pack JSON; otherwise 401 JSON.
  public func handlePackHttp(
    req : Http.Request,
    ac : AccessControl.AccessControlState,
    ap : UserApproval.UserApprovalState,
    state : Types.PluginState,
    replies : Types.ReplyState,
    sync : Types.PluginSyncState,
    now : Types.Timestamp,
  ) : ?Http.Response {
    if (not isPackRequest(req)) { return null };
    let m = req.method.toUpper();
    if (m == "OPTIONS") {
      return ?{ status_code = 204; headers = corsHeaders; body = "".encodeUtf8(); streaming_strategy = null; upgrade = null };
    };
    if (m != "GET" and m != "HEAD") {
      return ?jsonResponse(405, "{\"error\":\"method_not_allowed\",\"message\":\"只支持 GET\"}");
    };
    let authorized = switch (presentedKey(req)) {
      case (?k) { authorizeKey(ac, ap, sync, k) };
      case null { false };
    };
    if (not authorized) {
      return ?jsonResponse(401, "{\"error\":\"unauthorized\",\"message\":\"插件密钥缺失、错误或已撤销\"}");
    };
    ?jsonResponse(200, packJson(buildPack(state, replies, sync, now)));
  };
};
