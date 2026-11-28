import List "mo:core/List";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Text "mo:core/Text";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import UserApproval "mo:caffeineai-user-approval/approval";
import Types "../types/common";
import T "ingest-text";

module {
  // ------------------------------------------------------------ access

  public func isAdmin(ac : AccessControl.AccessControlState, caller : Principal) : Bool {
    not caller.isAnonymous() and AccessControl.isAdmin(ac, caller);
  };

  // Administrators and approved members.
  public func isMember(ac : AccessControl.AccessControlState, ap : UserApproval.UserApprovalState, caller : Principal) : Bool {
    not caller.isAnonymous() and (AccessControl.isAdmin(ac, caller) or UserApproval.isApproved(ap, caller));
  };

  // ----------------------------------------------------- privacy scan

  let phoneWords : [Text] = ["手机号", "电话号码", "phone number", "mobile number", "tel:", "whatsapp号"];
  let paymentWords : [Text] = ["iban", "cvv", "cvc", "card number", "credit card", "银行卡", "信用卡", "卡号", "银行账号", "收款账号", "account number", "routing number", "swift code"];
  let addressWords : [Text] = ["address", "地址", "street", "avenue", "apartment", "街道", "小区", "号楼", "邮编", "postcode", "zip code"];
  let keyWords : [Text] = ["api key", "api_key", "apikey", "secret", "password", "密码", "密钥", "bearer ", "sk-", "private key", "token"];
  let quoteWords : [Text] = ["@s.whatsapp.net", "@g.us", "@c.us", "@lid", "wa.me/", "quoted message", "引用了"];

  func hasAny(lower : Text, words : [Text]) : Bool {
    words.any(func w = lower.contains(#text w));
  };

  func isTokenChar(c : Char) : Bool {
    (c >= 'a' and c <= 'z') or (c >= 'A' and c <= 'Z') or (c >= '0' and c <= '9') or c == '_';
  };

  // Returns privacy findings for one piece of text (empty = clean).
  public func scanText(input : Text) : [Text] {
    let flags = List.empty<Text>();
    let lower = input.toLower();
    var run = 0;
    var plusRun = 0;
    var plus = false;
    var maxRun = 0;
    var maxPlus = 0;
    var tokenRun = 0;
    var maxToken = 0;
    for (c in input.toIter()) {
      if (c.isDigit()) {
        run += 1;
        if (plus) { plusRun += 1 };
        if (run > maxRun) { maxRun := run };
        if (plusRun > maxPlus) { maxPlus := plusRun };
      } else {
        run := 0;
        if (c == '+') {
          plus := true;
          plusRun := 0;
        } else if (plus and (c == ' ' or c == '-' or c == '(' or c == ')')) {
          // separator inside an international number
        } else {
          plus := false;
          plusRun := 0;
        };
      };
      if (isTokenChar(c)) {
        tokenRun += 1;
        if (tokenRun > maxToken) { maxToken := tokenRun };
      } else {
        tokenRun := 0;
      };
    };
    if (maxRun >= 9 or maxPlus >= 8 or hasAny(lower, phoneWords)) {
      flags.add("电话号码");
    };
    if (maxRun >= 13 or hasAny(lower, paymentWords)) {
      flags.add("支付信息");
    };
    if (hasAny(lower, addressWords)) {
      flags.add("地址");
    };
    if (maxToken >= 32 or hasAny(lower, keyWords)) {
      flags.add("密钥");
    };
    if (hasAny(lower, quoteWords)) {
      flags.add("他人客户引用");
    };
    flags.toArray();
  };

  public func scanTexts(texts : [Text]) : [Text] {
    let out = List.empty<Text>();
    for (t in texts.values()) {
      for (f in scanText(t).values()) {
        if (not out.contains(f)) { out.add(f) };
      };
    };
    out.toArray();
  };

  public type CaseText = {
    topic : Text;
    customerIntent : Text;
    knownFacts : [Text];
    internalActions : [Text];
    replyPoints : [Text];
    outcome : Text;
    closureEvidence : ?Text;
    tags : [Text];
  };

  public func caseTexts(c : CaseText) : [Text] {
    let closure : [Text] = switch (c.closureEvidence) { case (?t) { [t] }; case null { [] } };
    [c.topic, c.customerIntent, c.outcome].concat(c.knownFacts).concat(c.internalActions).concat(c.replyPoints).concat(c.tags).concat(closure);
  };

  public type RuleText = {
    topic : Text;
    customerScope : Text;
    trigger : Text;
    requiredChecks : [Text];
    branches : [Types.RuleBranch];
    missingInfoHandling : Text;
    allowedWording : [Text];
    forbiddenWording : [Text];
  };

  public func ruleTexts(r : RuleText) : [Text] {
    let branchTexts = r.branches.map(func b = b.condition # " " # b.action);
    [r.topic, r.customerScope, r.trigger, r.missingInfoHandling].concat(r.requiredChecks).concat(branchTexts).concat(r.allowedWording).concat(r.forbiddenWording);
  };

  public type TemplateText = {
    language : Text;
    channel : Text;
    requiredVariables : [Text];
    draftBody : Text;
    fallback : Text;
    forbiddenCommitments : [Text];
    sample : Text;
  };

  public func templateTexts(t : TemplateText) : [Text] {
    [t.draftBody, t.fallback, t.sample].concat(t.requiredVariables).concat(t.forbiddenCommitments);
  };

  public func joinText(xs : [Text]) : Text { xs.values().join("、") };

  // ------------------------------------------------------- validation

  func blank(t : Text) : Bool { t.trim(#char ' ').isEmpty() };

  func noBlank(ts : [Text]) : Bool { ts.all(func t = not blank(t)) };

  // Returns an error message when a formal case lacks required metadata.
  public func validateCase(input : Types.CaseInput) : ?Text {
    if (blank(input.topic)) { return ?"主题不能为空" };
    if (blank(input.customerScope)) { return ?"必须填写客户范围" };
    if (input.tags.size() == 0 or not noBlank(input.tags)) { return ?"必须至少有一个标签" };
    if (input.evidence.size() == 0) { return ?"必须提供来源引用" };
    null;
  };

  public func validateRule(input : Types.RuleInput, cases : Map.Map<Nat, Types.Case>) : ?Text {
    if (blank(input.topic)) { return ?"主题不能为空" };
    if (blank(input.customerScope)) { return ?"必须填写客户范围" };
    if (input.evidenceCaseIds.size() == 0) { return ?"必须提供来源案例引用" };
    for (cid in input.evidenceCaseIds.values()) {
      if (not cases.containsKey(cid)) { return ?"来源案例不存在" };
    };
    null;
  };

  public func validateTemplate(input : Types.TemplateInput, rules : Map.Map<Nat, Types.Rule>) : ?Text {
    if (blank(input.draftBody)) { return ?"模板正文不能为空" };
    if (blank(input.language)) { return ?"必须填写语言" };
    if (not rules.containsKey(input.ruleId)) { return ?"来源规则不存在" };
    null;
  };

  // ----------------------------------------------------------- search

  let generalScopes : [Text] = ["通用", "general", "all", "*", "全部"];

  func norm(t : Text) : Text { t.trim(#char ' ').toLower() };

  public func scopeMatches(itemScope : Text, requested : Text) : Bool {
    let item = norm(itemScope);
    item == norm(requested) or generalScopes.any(func g = g == item);
  };

  // Approved, inside its effective window and not expired.
  public func isLive(r : Types.Rule, now : Int) : Bool {
    if (r.status != #approved) { return false };
    switch (r.expiryDate) { case (?e) { if (now >= e) { return false } }; case null {} };
    switch (r.effectiveDate) { case (?d) { if (now < d) { return false } }; case null {} };
    true;
  };

  public func matchesText(texts : [Text], needle : Text) : Bool {
    let n = norm(needle);
    if (n.isEmpty()) { return true };
    texts.any(func t = t.toLower().contains(#text n));
  };

  // ------------------------------------------------------- collections

  public func valuesOf<V>(m : Map.Map<Nat, V>) : [V] {
    let out = List.empty<V>();
    for (v in m.values()) { out.add(v) };
    out.toArray();
  };

  public func pick<V>(m : Map.Map<Nat, V>, keep : V -> Bool, max : Nat) : [V] {
    let out = List.empty<V>();
    for (v in m.values()) {
      if (out.size() < max and keep(v)) { out.add(v) };
    };
    out.toArray();
  };

  public func paginate<T>(items : [T], offset : Nat, limit : Nat) : Types.Page<T> {
    let total = items.size();
    let lim = if (limit == 0 or limit > 200) { 200 } else { limit };
    if (offset >= total) { return { items = []; total; nextOffset = null } };
    let end = Nat.min(offset + lim, total);
    {
      items = items.sliceToArray(offset, end);
      total;
      nextOffset = if (end < total) { ?end } else { null };
    };
  };

  public func escalateTopics() : [Types.EscalateTopic] {
    [
      #quote,
      #refund,
      #compensation,
      #billingDispute,
      #paymentOrCredit,
      #cancellationOrInterception,
      #majorComplaint,
      #stockOrArrivalCommitment,
      #policyException,
      #privacyRisk,
    ];
  };

  // ------------------------------------------------------- revisions

  public func recordRevision(ops : Types.OpsState, target : Types.RevisionTarget, targetId : Nat, action : Types.RevisionAction, by : Principal, summary : Text) {
    let id = ops.counters.nextRevisionId;
    ops.counters.nextRevisionId += 1;
    ops.revisions.add(id, { id; target; targetId; action; by; at = Time.now(); summary });
  };

  public func actionOf(a : Types.ReviewAction) : Types.RevisionAction {
    switch (a) {
      case (#approve) { #approved };
      case (#reject) { #rejected };
      case (#sendBack) { #sentBack };
    };
  };

  // ------------------------------------------------------- de-identified export
  // Chosen behaviour: the default export returns every case with all free text passed through the strict masker
  // (phones, JIDs, amounts, addresses, payment details and keys replaced by placeholders). privacyFlags stay visible.

  func maskOpt(t : ?Text) : ?Text {
    switch (t) {
      case (?v) { ?T.maskSensitive(v) };
      case null { null };
    };
  };

  func maskAll(ts : [Text]) : [Text] { ts.map(T.maskSensitive) };

  public func deidCase(c : Types.Case) : Types.Case {
    {
      c with
      customerKey = T.maskSensitive(c.customerKey);
      topic = T.maskSensitive(c.topic);
      customerIntent = T.maskSensitive(c.customerIntent);
      knownFacts = maskAll(c.knownFacts);
      roles = {
        speakerRole = maskOpt(c.roles.speakerRole);
        itemOwner = maskOpt(c.roles.itemOwner);
        customerFacingReplier = maskOpt(c.roles.customerFacingReplier);
        authorisedDecisionMaker = maskOpt(c.roles.authorisedDecisionMaker);
      };
      internalActions = maskAll(c.internalActions);
      replyPoints = maskAll(c.replyPoints);
      outcome = T.maskSensitive(c.outcome);
      closureEvidence = maskOpt(c.closureEvidence);
      tags = maskAll(c.tags);
      customerScope = T.maskSensitive(c.customerScope);
    };
  };
};
