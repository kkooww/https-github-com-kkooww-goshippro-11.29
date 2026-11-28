import Nat "mo:core/Nat";
import Result "mo:core/Result";
import Runtime "mo:core/Runtime";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import UserApproval "mo:caffeineai-user-approval/approval";
import Types "../types/common";
import Lib "../lib/knowledge";
import Pipeline "../lib/pipeline";

mixin (
  accessControlState : AccessControl.AccessControlState,
  approvalState : UserApproval.UserApprovalState,
  knowledge : Types.KnowledgeState,
  ops : Types.OpsState,
  replies : Types.ReplyState,
) {
  // ---- reply options (generated automatically by the pipeline; humans only approve or reject)
  // Options whose expiresAt has passed are reported with status #expired and never returned as approved.
  public shared query ({ caller }) func listReplyOptions(offset : Nat, limit : Nat, status : ?Types.ReplyOptionStatus, groupRef : ?Text) : async Types.Page<Types.ReplyOption> {
    requireMember(caller);
    Pipeline.listOptions(replies, offset, limit, status, groupRef, Time.now());
  };

  public shared ({ caller }) func reviewReplyOption(id : Nat, decision : Types.ReplyDecision, note : ?Text) : async Result.Result<Types.ReplyOption, Types.ApiError> {
    if (not Lib.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    Pipeline.reviewOption(replies, id, decision, note, caller, Time.now());
  };

  // Approves pending options in one call; privacy-flagged, must-escalate, expired or missing ones are skipped
  // and reported with a Chinese reason.
  public shared ({ caller }) func batchApproveReplyOptions(ids : [Nat]) : async Result.Result<Types.BatchApproveResult, Types.ApiError> {
    if (not Lib.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    if (ids.size() > 200) { return #err(#invalid("一次最多批量批准 200 个回复选项")) };
    #ok(Pipeline.batchApprove(replies, ids, caller, Time.now()));
  };

  func requireMember(caller : Principal) {
    if (not Lib.isMember(accessControlState, approvalState, caller)) {
      Runtime.trap("unauthorized");
    };
  };

  // ---- cases (reviewers and administrators)
  public shared ({ caller }) func submitCase(input : Types.CaseInput) : async Result.Result<Types.CaseSubmitResult, Types.ApiError> {
    if (not Lib.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    switch (Lib.validateCase(input)) {
      case (?msg) { return #err(#invalid(msg)) };
      case null {};
    };
    let flags = Lib.scanTexts(Lib.caseTexts(input));
    let now = Time.now();
    let id = knowledge.counters.nextCaseId;
    knowledge.counters.nextCaseId += 1;
    let item : Types.Case = {
      input with
      id = id;
      reviewState = if (flags.size() == 0) { #pendingReview } else { #draft };
      privacyFlags = flags;
      createdBy = caller;
      createdAt = now;
      updatedAt = now;
    };
    knowledge.cases.add(id, item);
    Lib.recordRevision(ops, #caseItem, id, #created, caller, "提交案例" # (if (flags.size() == 0) { "" } else { "(含隐私标记,不可审批/检索)" }));
    #ok({ id; flagged = flags.size() > 0; privacyFlags = flags });
  };

  public shared ({ caller }) func updateCase(id : Nat, input : Types.CaseInput) : async Result.Result<Types.CaseSubmitResult, Types.ApiError> {
    if (not Lib.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    let old = switch (knowledge.cases.get(id)) {
      case (?c) { c };
      case null { return #err(#notFound) };
    };
    switch (Lib.validateCase(input)) {
      case (?msg) { return #err(#invalid(msg)) };
      case null {};
    };
    let flags = Lib.scanTexts(Lib.caseTexts(input));
    let item : Types.Case = {
      input with
      id = id;
      reviewState = if (flags.size() == 0) { #pendingReview } else { #draft };
      privacyFlags = flags;
      createdBy = old.createdBy;
      createdAt = old.createdAt;
      updatedAt = Time.now();
    };
    knowledge.cases.add(id, item);
    Lib.recordRevision(ops, #caseItem, id, #updated, caller, "修改案例,重新进入待审");
    #ok({ id; flagged = flags.size() > 0; privacyFlags = flags });
  };

  public shared query ({ caller }) func getCase(id : Nat) : async ?Types.Case {
    requireMember(caller);
    knowledge.cases.get(id);
  };

  public shared query ({ caller }) func listCases(offset : Nat, limit : Nat) : async Types.Page<Types.Case> {
    requireMember(caller);
    Lib.paginate(Lib.valuesOf(knowledge.cases), offset, limit);
  };

  // ---- rules
  public shared ({ caller }) func createRule(input : Types.RuleInput) : async Result.Result<Nat, Types.ApiError> {
    if (not Lib.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    switch (Lib.validateRule(input, knowledge.cases)) {
      case (?msg) { return #err(#invalid(msg)) };
      case null {};
    };
    let flags = Lib.scanTexts(Lib.ruleTexts(input));
    if (flags.size() > 0) {
      return #err(#invalid("规则文本含隐私信息:" # Lib.joinText(flags)));
    };
    let id = knowledge.counters.nextRuleId;
    knowledge.counters.nextRuleId += 1;
    let item : Types.Rule = {
      input with
      id = id;
      approver = null;
      version = 0;
      status = #pendingReview;
    };
    knowledge.rules.add(id, item);
    Lib.recordRevision(ops, #rule, id, #created, caller, "创建规则,待管理员审批");
    #ok(id);
  };

  public shared ({ caller }) func updateRule(id : Nat, input : Types.RuleInput) : async Result.Result<(), Types.ApiError> {
    if (not Lib.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    let old = switch (knowledge.rules.get(id)) {
      case (?r) { r };
      case null { return #err(#notFound) };
    };
    switch (Lib.validateRule(input, knowledge.cases)) {
      case (?msg) { return #err(#invalid(msg)) };
      case null {};
    };
    let flags = Lib.scanTexts(Lib.ruleTexts(input));
    if (flags.size() > 0) {
      return #err(#invalid("规则文本含隐私信息:" # Lib.joinText(flags)));
    };
    let item : Types.Rule = {
      input with
      id = id;
      approver = null;
      version = old.version;
      status = #pendingReview;
    };
    knowledge.rules.add(id, item);
    Lib.recordRevision(ops, #rule, id, #updated, caller, "修改规则,已审批状态撤销,需重新审批");
    #ok(());
  };

  // Administrator: pause or expire an approved rule (or move back to draft).
  public shared ({ caller }) func setRuleStatus(id : Nat, status : Types.KnowledgeStatus) : async Result.Result<(), Types.ApiError> {
    if (not Lib.isAdmin(accessControlState, caller)) { return #err(#unauthorized) };
    if (status == #approved) { return #err(#invalid("批准请使用审核操作")) };
    let old = switch (knowledge.rules.get(id)) {
      case (?r) { r };
      case null { return #err(#notFound) };
    };
    knowledge.rules.add(id, { old with status = status });
    let action : Types.RevisionAction = switch (status) {
      case (#paused) { #paused };
      case (#expired) { #expired };
      case _ { #updated };
    };
    Lib.recordRevision(ops, #rule, id, action, caller, "管理员变更规则状态");
    #ok(());
  };

  public shared query ({ caller }) func getRule(id : Nat) : async ?Types.Rule {
    requireMember(caller);
    knowledge.rules.get(id);
  };

  public shared query ({ caller }) func listRules(offset : Nat, limit : Nat) : async Types.Page<Types.Rule> {
    requireMember(caller);
    Lib.paginate(Lib.valuesOf(knowledge.rules), offset, limit);
  };

  // ---- templates
  public shared ({ caller }) func createTemplate(input : Types.TemplateInput) : async Result.Result<Nat, Types.ApiError> {
    if (not Lib.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    switch (Lib.validateTemplate(input, knowledge.rules)) {
      case (?msg) { return #err(#invalid(msg)) };
      case null {};
    };
    let flags = Lib.scanTexts(Lib.templateTexts(input));
    if (flags.size() > 0) {
      return #err(#invalid("模板文本含隐私信息:" # Lib.joinText(flags)));
    };
    let id = knowledge.counters.nextTemplateId;
    knowledge.counters.nextTemplateId += 1;
    let item : Types.Template = {
      input with
      id = id;
      version = 0;
      status = #pendingReview;
    };
    knowledge.templates.add(id, item);
    Lib.recordRevision(ops, #template, id, #created, caller, "创建模板,待管理员审批");
    #ok(id);
  };

  public shared ({ caller }) func updateTemplate(id : Nat, input : Types.TemplateInput) : async Result.Result<(), Types.ApiError> {
    if (not Lib.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    let old = switch (knowledge.templates.get(id)) {
      case (?t) { t };
      case null { return #err(#notFound) };
    };
    switch (Lib.validateTemplate(input, knowledge.rules)) {
      case (?msg) { return #err(#invalid(msg)) };
      case null {};
    };
    let flags = Lib.scanTexts(Lib.templateTexts(input));
    if (flags.size() > 0) {
      return #err(#invalid("模板文本含隐私信息:" # Lib.joinText(flags)));
    };
    let item : Types.Template = {
      input with
      id = id;
      version = old.version;
      status = #pendingReview;
    };
    knowledge.templates.add(id, item);
    Lib.recordRevision(ops, #template, id, #updated, caller, "修改模板,已审批状态撤销,需重新审批");
    #ok(());
  };

  public shared ({ caller }) func setTemplateStatus(id : Nat, status : Types.KnowledgeStatus) : async Result.Result<(), Types.ApiError> {
    if (not Lib.isAdmin(accessControlState, caller)) { return #err(#unauthorized) };
    if (status == #approved) { return #err(#invalid("批准请使用审核操作")) };
    let old = switch (knowledge.templates.get(id)) {
      case (?t) { t };
      case null { return #err(#notFound) };
    };
    knowledge.templates.add(id, { old with status = status });
    let action : Types.RevisionAction = switch (status) {
      case (#paused) { #paused };
      case (#expired) { #expired };
      case _ { #updated };
    };
    Lib.recordRevision(ops, #template, id, action, caller, "管理员变更模板状态");
    #ok(());
  };

  public shared query ({ caller }) func listTemplates(offset : Nat, limit : Nat) : async Types.Page<Types.Template> {
    requireMember(caller);
    Lib.paginate(Lib.valuesOf(knowledge.templates), offset, limit);
  };

  // ---- review actions: approve, reject, send back. Approving rules/templates is administrator-only.
  public shared ({ caller }) func reviewItem(target : Types.ReviewTarget, id : Nat, action : Types.ReviewAction, note : Text) : async Result.Result<(), Types.ApiError> {
    let now = Time.now();
    let summary = "审核:" # note;
    switch (target) {
      case (#caseItem) {
        if (not Lib.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
        let c = switch (knowledge.cases.get(id)) {
          case (?c) { c };
          case null { return #err(#notFound) };
        };
        let newState : Types.ReviewState = switch (action) {
          case (#approve) {
            let flags = Lib.scanTexts(Lib.caseTexts(c));
            if (c.privacyFlags.size() > 0 or flags.size() > 0) {
              return #err(#invalid("含隐私标记的案例不能批准"));
            };
            switch (Lib.validateCase(c)) {
              case (?msg) { return #err(#invalid(msg)) };
              case null {};
            };
            #approved;
          };
          case (#reject) { #rejected };
          case (#sendBack) { #sentBack };
        };
        knowledge.cases.add(id, { c with reviewState = newState; updatedAt = now });
        Lib.recordRevision(ops, #caseItem, id, Lib.actionOf(action), caller, summary);
        #ok(());
      };
      case (#rule) {
        if (not Lib.isAdmin(accessControlState, caller)) { return #err(#unauthorized) };
        let r = switch (knowledge.rules.get(id)) {
          case (?r) { r };
          case null { return #err(#notFound) };
        };
        let updated : Types.Rule = switch (action) {
          case (#approve) {
            if (Lib.scanTexts(Lib.ruleTexts(r)).size() > 0) {
              return #err(#invalid("含隐私信息的规则不能批准"));
            };
            switch (r.expiryDate) {
              case (?e) { if (now >= e) { return #err(#invalid("规则已过期,不能批准")) } };
              case null {};
            };
            {
              r with
              approver = ?caller;
              version = r.version + 1;
              effectiveDate = switch (r.effectiveDate) { case null { ?now }; case some { some } };
              status = #approved;
            };
          };
          case _ { { r with approver = null; status = #draft } };
        };
        knowledge.rules.add(id, updated);
        Lib.recordRevision(ops, #rule, id, Lib.actionOf(action), caller, summary);
        #ok(());
      };
      case (#template) {
        if (not Lib.isAdmin(accessControlState, caller)) { return #err(#unauthorized) };
        let t = switch (knowledge.templates.get(id)) {
          case (?t) { t };
          case null { return #err(#notFound) };
        };
        let updated : Types.Template = switch (action) {
          case (#approve) {
            if (Lib.scanTexts(Lib.templateTexts(t)).size() > 0) {
              return #err(#invalid("含隐私信息的模板不能批准"));
            };
            if (not knowledge.rules.containsKey(t.ruleId)) {
              return #err(#invalid("来源规则不存在"));
            };
            { t with version = t.version + 1; status = #approved };
          };
          case _ { { t with status = #draft } };
        };
        knowledge.templates.add(id, updated);
        Lib.recordRevision(ops, #template, id, Lib.actionOf(action), caller, summary);
        #ok(());
      };
    };
  };

  // ---- search: approved, unexpired items only; filters customer scope first.
  public shared query ({ caller }) func searchKnowledge(customerScope : Text, topic : ?Text, keyword : Text) : async Types.SearchResult {
    requireMember(caller);
    let now = Time.now();
    let topicText = topic ?? "";
    func ruleHit(r : Types.Rule) : Bool {
      Lib.scopeMatches(r.customerScope, customerScope) and Lib.isLive(r, now) and Lib.matchesText([r.topic], topicText) and Lib.matchesText(Lib.ruleTexts(r), keyword);
    };
    let rules = Lib.pick(knowledge.rules, ruleHit, 50);
    let templates = Lib.pick(
      knowledge.templates,
      func t = switch (knowledge.rules.get(t.ruleId)) {
        case (?r) { t.status == #approved and ruleHit(r) and Lib.matchesText(Lib.templateTexts(t), keyword) };
        case null { false };
      },
      50,
    );
    let cases = Lib.pick(
      knowledge.cases,
      func c = Lib.scopeMatches(c.customerScope, customerScope) and c.reviewState == #approved and c.privacyFlags.size() == 0 and Lib.matchesText([c.topic], topicText) and Lib.matchesText(Lib.caseTexts(c), keyword),
      50,
    );
    { rules; templates; cases };
  };

  // ---- exceptions
  public shared ({ caller }) func addException(input : Types.ExceptionInput) : async Result.Result<Nat, Types.ApiError> {
    if (not Lib.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    if (input.description.isEmpty()) { return #err(#invalid("描述不能为空")) };
    let sides : [Text] = [input.description, input.sideA ?? "", input.sideB ?? "", input.owner ?? ""];
    let flags = Lib.scanTexts(sides);
    if (flags.size() > 0) {
      return #err(#invalid("内容含隐私信息:" # Lib.joinText(flags)));
    };
    let id = knowledge.counters.nextExceptionId;
    knowledge.counters.nextExceptionId += 1;
    let item : Types.ExceptionItem = {
      input with
      id = id;
      resolution = null;
      handled = false;
      createdAt = Time.now();
    };
    knowledge.exceptions.add(id, item);
    #ok(id);
  };

  public shared ({ caller }) func resolveException(id : Nat, resolution : Text, handled : Bool) : async Result.Result<(), Types.ApiError> {
    if (not Lib.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    let old = switch (knowledge.exceptions.get(id)) {
      case (?e) { e };
      case null { return #err(#notFound) };
    };
    let flags = Lib.scanText(resolution);
    if (flags.size() > 0) {
      return #err(#invalid("内容含隐私信息:" # Lib.joinText(flags)));
    };
    knowledge.exceptions.add(id, { old with resolution = ?resolution; handled = handled });
    #ok(());
  };

  public shared query ({ caller }) func listExceptions(offset : Nat, limit : Nat) : async Types.Page<Types.ExceptionItem> {
    requireMember(caller);
    Lib.paginate(Lib.valuesOf(knowledge.exceptions), offset, limit);
  };

  // ---- fixed must-escalate topic list
  public query func listMustEscalateTopics() : async [Types.EscalateTopic] {
    Lib.escalateTopics();
  };

  // ---- de-identified table exports
  // Chosen behaviour: every case is exported (partial results stay exportable) but with all free text masked,
  // flagged cases included, so the default export never carries raw phones, JIDs, amounts, addresses or keys.
  public shared query ({ caller }) func exportCases(offset : Nat, limit : Nat) : async Types.Page<Types.Case> {
    requireMember(caller);
    Lib.paginate(Lib.valuesOf(knowledge.cases).map(Lib.deidCase), offset, limit);
  };

  public shared query ({ caller }) func exportRules(offset : Nat, limit : Nat) : async Types.Page<Types.Rule> {
    requireMember(caller);
    Lib.paginate(Lib.valuesOf(knowledge.rules), offset, limit);
  };

  public shared query ({ caller }) func exportTemplates(offset : Nat, limit : Nat) : async Types.Page<Types.Template> {
    requireMember(caller);
    Lib.paginate(Lib.valuesOf(knowledge.templates), offset, limit);
  };

  public shared query ({ caller }) func exportExceptions(offset : Nat, limit : Nat) : async Types.Page<Types.ExceptionItem> {
    requireMember(caller);
    Lib.paginate(Lib.valuesOf(knowledge.exceptions), offset, limit);
  };
};
