import Iter "mo:core/Iter";
import Time "mo:core/Time";
import Int "mo:core/Int";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Http "mo:caffeineai-http-endpoints/Http";
import MixinHttpEndpoints "mo:caffeineai-http-endpoints/MixinHttpEndpoints";
import AccessControl "mo:caffeineai-authorization/access-control";
import MixinAuthorization "mo:caffeineai-authorization/MixinAuthorization";
import MixinUserApproval "mo:caffeineai-user-approval/MixinUserApproval";
import MixinMemberInvites "mo:caffeineai-user-approval/MixinMemberInvites";
import Invites "mo:caffeineai-user-approval/invites";
import UserApproval "mo:caffeineai-user-approval/approval";
import OQL "mo:caffeineai-oql";
import Expose "mo:caffeineai-oql/Expose";
import Entity "mo:caffeineai-oql/Entity";
import RecordValue "mo:caffeineai-oql/RecordValue";
import NatValue "mo:caffeineai-oql/NatValue";
import IntValue "mo:caffeineai-oql/IntValue";
import TextValue "mo:caffeineai-oql/TextValue";
import BoolValue "mo:caffeineai-oql/BoolValue";
import Types "types/common";
import Knowledge "lib/knowledge";
import IngestText "lib/ingest-text";
import PluginLib "lib/plugin";
import PipelineLib "lib/pipeline";
import IngestMixin "mixins/ingest";
import KnowledgeMixin "mixins/knowledge";
import ShadowEvalMixin "mixins/shadow-eval";
import PluginMixin "mixins/plugin";
import PipelineMixin "mixins/pipeline";
import ApiDocMixin "mixins/api-doc";

actor {
  // ---- access control, approval and invite links (roles: administrator + approved reviewer)
  let accessControlState : AccessControl.AccessControlState;
  include MixinAuthorization(accessControlState, null);

  let approvalState : UserApproval.UserApprovalState;
  include MixinUserApproval(accessControlState, approvalState);

  let invitesState : Invites.InvitesState;
  include MixinMemberInvites(accessControlState, approvalState, invitesState);

  // ---- application state
  let ingest : Types.IngestState;
  let knowledge : Types.KnowledgeState;
  let ops : Types.OpsState;
  let plugin : Types.PluginState;
  let pipeline : Types.PipelineState;
  let replies : Types.ReplyState;
  let pluginSync : Types.PluginSyncState;
  let readReport : Types.ReadReportState;

  // ---- domain APIs (shadow replies use the Caffeine Inference backend path inside the shadow-eval mixin)
  include IngestMixin(accessControlState, approvalState, ingest, knowledge, readReport);
  include KnowledgeMixin(accessControlState, approvalState, knowledge, ops, replies);
  include ShadowEvalMixin(accessControlState, approvalState, ingest, knowledge, ops);

  include PluginMixin(accessControlState, approvalState, knowledge, plugin, replies, pluginSync);

  include PipelineMixin(accessControlState, approvalState, ingest, knowledge, ops, plugin, replies, pluginSync, pipeline);

  include ApiDocMixin();

  // ---- inbound HTTP: plugin sync. GET /plugin/pack (raw host) with the personal key in the
  // `x-plugin-key` header or `?key=` query parameter returns the latest de-identified pack JSON;
  // missing or wrong keys get 401. Read-only, so everything is answered on the query path.
  func onHttpQuery(req : Http.Request) : Http.Response {
    PluginLib.handlePackHttp(req, accessControlState, approvalState, plugin, replies, pluginSync, Time.now()) ?? Http.notFound();
  };

  // The query path never upgrades; answer a direct update call the same read-only way.
  func onHttpUpdate(req : Http.Request) : async Http.Response {
    PluginLib.handlePackHttp(req, accessControlState, approvalState, plugin, replies, pluginSync, Time.now()) ?? Http.notFound();
  };

  include MixinHttpEndpoints(onHttpQuery, onHttpUpdate);

  // ---- OQL: de-identified views of the stored data.
  // Row ownership rule: administrators and approved members see all rows of a table; everybody else none.
  // Raw evidence (rawRows, rawRowIndex, native chat messages, messageIndex) is NOT exposed through OQL:
  // it stays behind the administrator-only exportRaw* methods.
  func oqlCanSee(caller : Principal, _owner : OQL.Value) : Bool {
    Knowledge.isMember(accessControlState, approvalState, caller);
  };

  func riskText(r : Types.RiskLevel) : Text {
    switch (r) {
      case (#low) { "low" };
      case (#medium) { "medium" };
      case (#high) { "high" };
    };
  };

  func caseStatusText(s : Types.CaseStatus) : Text {
    switch (s) {
      case (#unanswered) { "unanswered" };
      case (#acknowledged) { "acknowledged" };
      case (#substantiveReply) { "substantiveReply" };
      case (#waitingCustomer) { "waitingCustomer" };
      case (#waitingInternal) { "waitingInternal" };
      case (#handledAwaitingNotice) { "handledAwaitingNotice" };
      case (#closed) { "closed" };
      case (#unverified) { "unverified" };
    };
  };

  func reviewStateText(s : Types.ReviewState) : Text {
    switch (s) {
      case (#draft) { "draft" };
      case (#pendingReview) { "pendingReview" };
      case (#approved) { "approved" };
      case (#rejected) { "rejected" };
      case (#sentBack) { "sentBack" };
    };
  };

  func knowledgeStatusText(s : Types.KnowledgeStatus) : Text {
    switch (s) {
      case (#draft) { "draft" };
      case (#pendingReview) { "pendingReview" };
      case (#approved) { "approved" };
      case (#paused) { "paused" };
      case (#expired) { "expired" };
    };
  };

  func revisionTargetText(t : Types.RevisionTarget) : Text {
    switch (t) {
      case (#caseItem) { "case" };
      case (#rule) { "rule" };
      case (#template) { "template" };
      case (#snapshot) { "snapshot" };
    };
  };

  func revisionActionText(a : Types.RevisionAction) : Text {
    switch (a) {
      case (#created) { "created" };
      case (#updated) { "updated" };
      case (#approved) { "approved" };
      case (#rejected) { "rejected" };
      case (#sentBack) { "sentBack" };
      case (#paused) { "paused" };
      case (#expired) { "expired" };
      case (#rolledBack) { "rolledBack" };
    };
  };

  func oqlTab(t : Types.TabStat) : Types.OqlTab {
    {
      tab = t.tab;
      headerRowIndex = t.headerRowIndex;
      rowCount = t.rowCount;
      timeStart = t.timeStart;
      timeEnd = t.timeEnd;
      lastSessionId = t.lastSessionId;
      lastUploadedAt = t.lastUploadedAt;
    };
  };

  func oqlSession(s : Types.UploadSession) : Types.OqlSession {
    {
      id = s.id;
      tab = s.tab;
      fileName = s.fileName;
      mode = switch (s.mode) {
        case (#full) { "full" };
        case (#incremental(_)) { "incremental" };
      };
      status = switch (s.status) {
        case (#open) { "open" };
        case (#finished) { "finished" };
      };
      rowsReceived = s.rowsReceived;
      rowsAdded = s.rowsAdded;
      rowsDuplicate = s.rowsDuplicate;
      startedAt = s.startedAt;
      finishedAt = s.finishedAt;
    };
  };

  func oqlMessage(m : Types.ChatMessage) : Types.OqlMessage {
    {
      id = m.id;
      groupRef = IngestText.groupRef(m.groupJid);
      messageRef = m.nativeMessageId;
      version = m.version;
      sentAt = m.sentAt;
      senderRole = IngestText.senderRef(m.sender);
      messageType = m.messageType;
      bodyDeidentified = IngestText.maskText(m.body);
      isCurrent = m.isCurrent;
      isRevoked = m.isRevoked;
      missingKeyEvidence = m.missingKeyEvidence;
    };
  };

  func oqlCase(c : Types.Case) : Types.OqlCase {
    {
      id = c.id;
      customerKey = c.customerKey;
      topic = c.topic;
      risk = riskText(c.risk);
      language = c.language;
      startTime = c.startTime;
      endTime = c.endTime;
      customerIntent = c.customerIntent;
      outcome = c.outcome;
      closureEvidence = c.closureEvidence;
      status = caseStatusText(c.status);
      reviewState = reviewStateText(c.reviewState);
      customerScope = c.customerScope;
      completenessScore = c.scores.completeness;
      evidenceScore = c.scores.evidence;
      reuseScore = c.scores.reuse;
      evidenceCount = c.evidence.size();
      createdAt = c.createdAt;
      updatedAt = c.updatedAt;
    };
  };

  func oqlRule(r : Types.Rule) : Types.OqlRule {
    {
      id = r.id;
      topic = r.topic;
      customerScope = r.customerScope;
      trigger = r.trigger;
      escalationTarget = r.escalationTarget;
      evidenceCount = r.evidenceCaseIds.size();
      version = r.version;
      status = knowledgeStatusText(r.status);
      effectiveDate = r.effectiveDate;
      reviewDate = r.reviewDate;
      expiryDate = r.expiryDate;
    };
  };

  func oqlTemplate(t : Types.Template) : Types.OqlTemplate {
    {
      id = t.id;
      ruleId = t.ruleId;
      language = t.language;
      channel = t.channel;
      applicableStatus = switch (t.applicableStatus) {
        case (?s) { ?caseStatusText(s) };
        case null { null };
      };
      version = t.version;
      status = knowledgeStatusText(t.status);
      draftBody = t.draftBody;
      fallback = t.fallback;
      sample = t.sample;
    };
  };

  func oqlException(e : Types.ExceptionItem) : Types.OqlException {
    {
      id = e.id;
      kind = switch (e.kind) {
        case (#conflict) { "conflict" };
        case (#missing) { "missing" };
      };
      description = e.description;
      sideA = e.sideA;
      sideB = e.sideB;
      blocking = e.blocking;
      owner = e.owner;
      resolution = e.resolution;
      handled = e.handled;
      createdAt = e.createdAt;
    };
  };

  func oqlShadow(s : Types.ShadowRecord) : Types.OqlShadow {
    {
      id = s.id;
      createdAt = s.createdAt;
      customerScope = s.customerScope;
      outcome = switch (s.result.outcome) {
        case (#draft) { "draft" };
        case (#escalate) { "escalate" };
      };
      language = s.result.language;
      rationaleZh = s.result.rationaleZh;
      escalationReason = s.result.escalationReason;
      humanLabel = switch (s.humanLabel) {
        case (?#correct) { ?"correct" };
        case (?#wrong) { ?"wrong" };
        case null { null };
      };
      labelNote = s.labelNote;
    };
  };

  func oqlEvalCase(c : Types.EvalCase) : Types.OqlEvalCase {
    {
      id = c.id;
      customerScope = c.customerScope;
      expected = switch (c.expected) {
        case (#escalate) { "escalate" };
        case (#reply(_)) { "reply" };
      };
      createdAt = c.createdAt;
    };
  };

  func oqlEvalRun(r : Types.EvalRun) : Types.OqlEvalRun {
    {
      id = r.id;
      startedAt = r.startedAt;
      total = r.total;
      passed = r.passed;
      fabricatedFacts = r.fabricatedFacts;
      leakedData = r.leakedData;
      unauthorisedCommitments = r.unauthorisedCommitments;
      escalationRecallBp = r.escalationRecallBp;
      hardGatePassed = r.hardGatePassed;
    };
  };

  func oqlRevision(r : Types.Revision) : Types.OqlRevision {
    {
      id = r.id;
      target = revisionTargetText(r.target);
      targetId = r.targetId;
      action = revisionActionText(r.action);
      at = r.at;
      summary = r.summary;
    };
  };

  func oqlSnapshot(s : Types.Snapshot) : Types.OqlSnapshot {
    {
      id = s.id;
      createdAt = s.createdAt;
      note = s.note;
      ruleCount = s.rules.size();
      templateCount = s.templates.size();
    };
  };

  func feedbackStateText(s : Types.FeedbackReviewState) : Text {
    switch (s) {
      case (#pending) { "pending" };
      case (#adopted) { "adopted" };
      case (#ignored) { "ignored" };
    };
  };

  func oqlGroupMapping(m : Types.GroupMapping) : Types.OqlGroupMapping {
    {
      id = m.id;
      groupName = IngestText.maskText(m.groupName);
      customerName = m.customerName;
      customerKey = m.customerKey;
      updatedAt = m.updatedAt;
      source = switch (pluginSync.mappingSources.get(m.id)) {
        case (?#auto) { "auto" };
        case _ { "manual" };
      };
      groupRef = pluginSync.mappingGroupRefs.get(m.id);
    };
  };

  func replyStatusText(s : Types.ReplyOptionStatus) : Text {
    switch (s) {
      case (#pendingReview) { "pendingReview" };
      case (#approved) { "approved" };
      case (#rejected) { "rejected" };
      case (#expired) { "expired" };
    };
  };

  func oqlReplyOption(o : Types.ReplyOption) : Types.OqlReplyOption {
    {
      id = o.id;
      groupRef = o.groupRef;
      caseId = o.caseId;
      ruleId = o.ruleId;
      templateId = o.templateId;
      scenario = IngestText.maskText(o.scenario);
      topic = IngestText.maskText(o.topic);
      language = o.language;
      // privacy-flagged drafts never leave the canister through OQL
      draftText = if (o.privacyFlagged) { "" } else { IngestText.maskText(o.draftText) };
      rationaleZh = IngestText.maskText(o.rationaleZh);
      basisSummary = IngestText.maskText(o.basisSummary);
      evidenceCount = o.evidence.size();
      status = switch (o.status, o.expiresAt) {
        case ((#pendingReview or #approved), ?e) {
          if (Time.now() >= e) { "expired" } else { replyStatusText(o.status) };
        };
        case _ { replyStatusText(o.status) };
      };
      unverified = o.unverified;
      escalate = o.escalate;
      privacyFlagged = o.privacyFlagged;
      createdAt = o.createdAt;
      expiresAt = o.expiresAt;
      reviewedAt = o.reviewedAt;
      reviewNote = switch (o.reviewNote) {
        case (?n) { ?IngestText.maskText(n) };
        case null { null };
      };
    };
  };

  func pipelineStageText(s : Types.PipelineStage) : Text {
    switch (s) {
      case (#eventSplit) { "eventSplit" };
      case (#cases) { "cases" };
      case (#rulesTemplates) { "rulesTemplates" };
      case (#replyOptions) { "replyOptions" };
      case (#groupMapping) { "groupMapping" };
      case (#packRefresh) { "packRefresh" };
      case (#done) { "done" };
    };
  };

  func oqlPipelineRun(s : Types.PipelineStatus) : Types.OqlPipelineRun {
    {
      runId = s.runId;
      stage = pipelineStageText(s.stage);
      done = s.done;
      startedAt = s.startedAt;
      updatedAt = s.updatedAt;
      finishedAt = s.finishedAt;
      events = s.totals.events;
      cases = s.totals.cases;
      rules = s.totals.rules;
      templates = s.totals.templates;
      replyOptions = s.totals.replyOptions;
      groupMappings = s.totals.groupMappings;
      packVersion = s.totals.packVersion;
      processedEventCount = s.processedEventCount;
      lastError = s.lastError;
    };
  };

  func oqlPipelineStage(v : Types.StageView) : Types.OqlPipelineStage {
    {
      stage = pipelineStageText(v.stage);
      processed = v.processed;
      remaining = v.remaining;
      generated = v.generated;
      finished = v.finished;
    };
  };

  func oqlPendingEvent(e : Types.PipelineEvent) : Types.OqlPendingEvent {
    let groupRef = IngestText.groupRef(e.groupJid);
    {
      id = groupRef # ":" # e.startAt.toText() # ":" # e.endAt.toText();
      groupRef;
      messageCount = e.messageIds.size();
      startAt = e.startAt;
      endAt = e.endAt;
    };
  };

  func oqlPluginKey(k : Types.PluginAccessKey) : Types.OqlPluginKey {
    {
      id = k.id;
      owner = k.owner.toText();
      name = k.name;
      createdAt = k.createdAt;
      revoked = k.revokedAt != null;
    };
  };

  // Plugin keys: each member sees only their own key rows; administrators see all.
  func oqlCanSeeKey(caller : Principal, owner : OQL.Value) : Bool {
    AccessControl.isAdmin(accessControlState, caller) or owner == #text(caller.toText());
  };

  func oqlFeedback(r : Types.FeedbackRecord) : Types.OqlFeedback {
    {
      id = r.id;
      importedAt = r.importedAt;
      occurredAt = r.occurredAt;
      groupName = IngestText.maskText(r.groupName);
      scenarioId = r.scenarioId;
      topic = r.topic;
      suggestionId = r.suggestionId;
      suggestionText = IngestText.maskText(r.suggestionText);
      finalText = IngestText.maskText(r.finalText);
      reviewState = feedbackStateText(r.reviewState);
      reviewerNote = switch (r.reviewerNote) {
        case (?n) { ?IngestText.maskText(n) };
        case null { null };
      };
    };
  };

  func oqlPackExport(p : Types.PackExportMeta) : Types.OqlPackExport {
    {
      id = p.id;
      version = p.version;
      generatedAt = p.generatedAt;
      approvedOptionCount = p.approvedOptionIds.size();
    };
  };

  func oqlReadReportTab(t : Types.TabReport) : Types.OqlReadReportTab {
    {
      tab = t.tab;
      recognizedTab = t.recognizedTab;
      uploaded = t.uploaded;
      headerRowIndex = t.headerRowIndex;
      rowCount = t.rowCount;
      timeStart = t.timeStart;
      timeEnd = t.timeEnd;
      conformance = switch (t.conformance) {
        case (#conformant) { "符合" };
        case (#partial) { "部分符合" };
        case (#nonConformant) { "不符合" };
      };
      columnCount = t.columns.size();
      missingRequiredCount = t.missingRequired.size();
      missingOptionalCount = t.missingOptional.size();
      unrecognizedColumnCount = t.unrecognizedColumns.size();
      issueCount = t.issues.size();
    };
  };

  include Expose({
    entities = [
      Entity.new<Types.OqlReadReportTab>("readReportTab", func() = readReport.cachedTabs.values().map(oqlReadReportTab), "ReadReportTab", "tab")
        .sample({
          tab = "";
          recognizedTab = ?"";
          uploaded = false;
          headerRowIndex = ?0;
          rowCount = 0;
          timeStart = ?0;
          timeEnd = ?0;
          conformance = "";
          columnCount = 0;
          missingRequiredCount = 0;
          missingOptionalCount = 0;
          unrecognizedColumnCount = 0;
          issueCount = 0;
        })
        .ownedByWith("tab", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlGroupMapping>("groupMapping", func() = plugin.groupMappings.values().map(oqlGroupMapping), "GroupMapping", "id")
        .sample({ id = 0; groupName = ""; customerName = ""; customerKey = ?""; updatedAt = 0; source = ""; groupRef = ?"" })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlReplyOption>("replyOption", func() = replies.options.values().map(oqlReplyOption), "ReplyOption", "id")
        .sample({
          id = 0;
          groupRef = "";
          caseId = 0;
          ruleId = ?0;
          templateId = ?0;
          scenario = "";
          topic = "";
          language = "";
          draftText = "";
          rationaleZh = "";
          basisSummary = "";
          evidenceCount = 0;
          status = "";
          unverified = false;
          escalate = false;
          privacyFlagged = false;
          createdAt = 0;
          expiresAt = ?0;
          reviewedAt = ?0;
          reviewNote = ?"";
        })
        .edge("caseId", "case")
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlPipelineRun>("pipelineRun", func() = [oqlPipelineRun(PipelineLib.status(pipeline, pluginSync, Time.now()))].values(), "PipelineRun", "runId")
        .sample({
          runId = 0;
          stage = "";
          done = false;
          startedAt = ?0;
          updatedAt = ?0;
          finishedAt = ?0;
          events = 0;
          cases = 0;
          rules = 0;
          templates = 0;
          replyOptions = 0;
          groupMappings = 0;
          packVersion = 0;
          processedEventCount = 0;
          lastError = ?"";
        })
        .ownedByWith("runId", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlPipelineStage>("pipelineStage", func() = PipelineLib.status(pipeline, pluginSync, Time.now()).stages.values().map(oqlPipelineStage), "PipelineStage", "stage")
        .sample({ stage = ""; processed = 0; remaining = 0; generated = 0; finished = false })
        .ownedByWith("stage", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlPendingEvent>("pendingEvent", func() = pipeline.pendingEvents.values().map(oqlPendingEvent), "PendingEvent", "id")
        .sample({ id = ""; groupRef = ""; messageCount = 0; startAt = 0; endAt = 0 })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlPluginKey>("pluginKey", func() = pluginSync.keys.values().map(oqlPluginKey), "PluginKey", "id")
        .sample({ id = 0; owner = ""; name = ""; createdAt = 0; revoked = false })
        .ownedByWith("owner", oqlCanSeeKey)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlFeedback>("feedbackRecord", func() = plugin.feedback.values().map(oqlFeedback), "FeedbackRecord", "id")
        .sample({ id = ""; importedAt = 0; occurredAt = 0; groupName = ""; scenarioId = ""; topic = ""; suggestionId = ""; suggestionText = ""; finalText = ""; reviewState = ""; reviewerNote = ?"" })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlPackExport>("packExport", func() = plugin.packExports.values().map(oqlPackExport), "PackExport", "id")
        .sample({ id = 0; version = ""; generatedAt = 0; approvedOptionCount = 0 })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlTab>("tab", func() = ingest.tabs.values().map(oqlTab), "Tab", "tab")
        .sample({ tab = ""; headerRowIndex = 0; rowCount = 0; timeStart = ?0; timeEnd = ?0; lastSessionId = 0; lastUploadedAt = 0 })
        .ownedByWith("tab", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlSession>("uploadSession", func() = ingest.sessions.values().map(oqlSession), "UploadSession", "id")
        .sample({ id = 0; tab = ""; fileName = ""; mode = ""; status = ""; rowsReceived = 0; rowsAdded = 0; rowsDuplicate = 0; startedAt = 0; finishedAt = ?0 })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlMessage>("message", func() = ingest.messages.values().map(oqlMessage), "Message", "id")
        .sample({ id = 0; groupRef = ""; messageRef = ""; version = 0; sentAt = ?0; senderRole = ""; messageType = ""; bodyDeidentified = ""; isCurrent = true; isRevoked = false; missingKeyEvidence = false })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlCase>(
        "case",
        func() = knowledge.cases.values().filter(func c = c.privacyFlags.size() == 0).map(oqlCase),
        "Case",
        "id",
      )
        .sample({
          id = 0;
          customerKey = "";
          topic = "";
          risk = "";
          language = "";
          startTime = 0;
          endTime = ?0;
          customerIntent = "";
          outcome = "";
          closureEvidence = ?"";
          status = "";
          reviewState = "";
          customerScope = "";
          completenessScore = 0;
          evidenceScore = 0;
          reuseScore = 0;
          evidenceCount = 0;
          createdAt = 0;
          updatedAt = 0;
        })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlRule>("rule", func() = knowledge.rules.values().map(oqlRule), "Rule", "id")
        .sample({ id = 0; topic = ""; customerScope = ""; trigger = ""; escalationTarget = ?""; evidenceCount = 0; version = 0; status = ""; effectiveDate = ?0; reviewDate = ?0; expiryDate = ?0 })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlTemplate>("template", func() = knowledge.templates.values().map(oqlTemplate), "Template", "id")
        .sample({ id = 0; ruleId = 0; language = ""; channel = ""; applicableStatus = ?""; version = 0; status = ""; draftBody = ""; fallback = ""; sample = "" })
        .edge("ruleId", "rule")
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlException>("exception", func() = knowledge.exceptions.values().map(oqlException), "Exception", "id")
        .sample({ id = 0; kind = ""; description = ""; sideA = ?""; sideB = ?""; blocking = false; owner = ?""; resolution = ?""; handled = false; createdAt = 0 })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlShadow>("shadowRecord", func() = ops.shadowRecords.values().map(oqlShadow), "ShadowRecord", "id")
        .sample({ id = 0; createdAt = 0; customerScope = ""; outcome = ""; language = ""; rationaleZh = ""; escalationReason = ?""; humanLabel = ?""; labelNote = ?"" })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlEvalCase>("evalCase", func() = ops.evalCases.values().map(oqlEvalCase), "EvalCase", "id")
        .sample({ id = 0; customerScope = ""; expected = ""; createdAt = 0 })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlEvalRun>("evalRun", func() = ops.evalRuns.values().map(oqlEvalRun), "EvalRun", "id")
        .sample({ id = 0; startedAt = 0; total = 0; passed = 0; fabricatedFacts = 0; leakedData = 0; unauthorisedCommitments = 0; escalationRecallBp = 0; hardGatePassed = false })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlRevision>("revision", func() = ops.revisions.values().map(oqlRevision), "Revision", "id")
        .sample({ id = 0; target = ""; targetId = 0; action = ""; at = 0; summary = "" })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
      Entity.new<Types.OqlSnapshot>("snapshot", func() = ops.snapshots.values().map(oqlSnapshot), "Snapshot", "id")
        .sample({ id = 0; createdAt = 0; note = ""; ruleCount = 0; templateCount = 0 })
        .ownedByWith("id", oqlCanSee)
        .controllerOrScoped()
        .build(),
    ];
  });
};
