import Map "mo:core/Map";
import AccessControl "mo:caffeineai-authorization/access-control";
import Invites "mo:caffeineai-user-approval/invites";
import UserApproval "mo:caffeineai-user-approval/approval";

module {
  type Timestamp = Int;

  type UploadMode = { #full; #incremental : { overlapHours : Nat } };
  type UploadStatus = { #open; #finished };
  type UploadSession = {
    id : Nat;
    tab : Text;
    fileName : Text;
    mode : UploadMode;
    headerRowIndex : ?Nat;
    columns : [Text];
    startedBy : Principal;
    startedAt : Timestamp;
    finishedAt : ?Timestamp;
    status : UploadStatus;
    rowsReceived : Nat;
    rowsAdded : Nat;
    rowsDuplicate : Nat;
  };
  type RawRow = {
    id : Nat;
    sessionId : Nat;
    tab : Text;
    rowIndex : Nat;
    cells : [Text];
    rowKey : Text;
    uploadedAt : Timestamp;
  };
  type ChatMessage = {
    id : Nat;
    sessionId : Nat;
    groupJid : Text;
    nativeMessageId : Text;
    version : Nat;
    previousVersionId : ?Nat;
    sentAt : ?Timestamp;
    sender : Text;
    messageType : Text;
    body : Text;
    isCurrent : Bool;
    isRevoked : Bool;
    missingKeyEvidence : Bool;
    rawRowId : Nat;
  };
  type TabStat = {
    tab : Text;
    headerRowIndex : Nat;
    columns : [Text];
    rowCount : Nat;
    timeStart : ?Timestamp;
    timeEnd : ?Timestamp;
    lastSessionId : Nat;
    lastUploadedAt : Timestamp;
  };
  type IngestState = {
    sessions : Map.Map<Nat, UploadSession>;
    tabs : Map.Map<Text, TabStat>;
    rawRows : Map.Map<Nat, RawRow>;
    rawRowIndex : Map.Map<Text, Nat>;
    messages : Map.Map<Nat, ChatMessage>;
    messageIndex : Map.Map<Text, Nat>;
    counters : { var nextSessionId : Nat; var nextRawRowId : Nat; var nextMessageId : Nat };
  };

  type CaseStatus = {
    #unanswered;
    #acknowledged;
    #substantiveReply;
    #waitingCustomer;
    #waitingInternal;
    #handledAwaitingNotice;
    #closed;
    #unverified;
  };
  type RiskLevel = { #low; #medium; #high };
  type ReviewState = { #draft; #pendingReview; #approved; #rejected; #sentBack };
  type RoleRecord = {
    speakerRole : ?Text;
    itemOwner : ?Text;
    customerFacingReplier : ?Text;
    authorisedDecisionMaker : ?Text;
  };
  type EvidenceRef = { groupRef : Text; messageId : Text };
  type QualityScores = { completeness : Nat; evidence : Nat; reuse : Nat };
  type Case = {
    id : Nat;
    customerKey : Text;
    topic : Text;
    risk : RiskLevel;
    language : Text;
    startTime : Timestamp;
    endTime : ?Timestamp;
    customerIntent : Text;
    knownFacts : [Text];
    roles : RoleRecord;
    internalActions : [Text];
    replyPoints : [Text];
    outcome : Text;
    closureEvidence : ?Text;
    evidence : [EvidenceRef];
    tags : [Text];
    customerScope : Text;
    status : CaseStatus;
    reviewState : ReviewState;
    scores : QualityScores;
    privacyFlags : [Text];
    createdBy : Principal;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };
  type KnowledgeStatus = { #draft; #pendingReview; #approved; #paused; #expired };
  type RuleBranch = { condition : Text; action : Text };
  type Rule = {
    id : Nat;
    topic : Text;
    customerScope : Text;
    trigger : Text;
    requiredChecks : [Text];
    branches : [RuleBranch];
    missingInfoHandling : Text;
    allowedWording : [Text];
    forbiddenWording : [Text];
    escalationTarget : ?Text;
    evidenceCaseIds : [Nat];
    approver : ?Principal;
    version : Nat;
    effectiveDate : ?Timestamp;
    reviewDate : ?Timestamp;
    expiryDate : ?Timestamp;
    status : KnowledgeStatus;
  };
  type Template = {
    id : Nat;
    ruleId : Nat;
    language : Text;
    channel : Text;
    applicableStatus : ?CaseStatus;
    requiredVariables : [Text];
    draftBody : Text;
    fallback : Text;
    forbiddenCommitments : [Text];
    sample : Text;
    version : Nat;
    status : KnowledgeStatus;
  };
  type ExceptionKind = { #conflict; #missing };
  type ExceptionItem = {
    id : Nat;
    kind : ExceptionKind;
    description : Text;
    sideA : ?Text;
    sideB : ?Text;
    evidenceA : [EvidenceRef];
    evidenceB : [EvidenceRef];
    blocking : Bool;
    owner : ?Text;
    resolution : ?Text;
    handled : Bool;
    createdAt : Timestamp;
  };
  type KnowledgeState = {
    cases : Map.Map<Nat, Case>;
    rules : Map.Map<Nat, Rule>;
    templates : Map.Map<Nat, Template>;
    exceptions : Map.Map<Nat, ExceptionItem>;
    counters : { var nextCaseId : Nat; var nextRuleId : Nat; var nextTemplateId : Nat; var nextExceptionId : Nat };
  };

  type ShadowOutcome = { #draft; #escalate };
  type ShadowLabel = { #correct; #wrong };
  type ShadowResult = {
    recordId : Nat;
    outcome : ShadowOutcome;
    draft : ?Text;
    language : Text;
    rationaleZh : Text;
    citedRuleIds : [Nat];
    citedCaseIds : [Nat];
    escalationReason : ?Text;
    missingInfo : [Text];
  };
  type ShadowRecord = {
    id : Nat;
    createdAt : Timestamp;
    createdBy : Principal;
    customerMessage : Text;
    customerScope : Text;
    result : ShadowResult;
    humanLabel : ?ShadowLabel;
    labelNote : ?Text;
    labelledBy : ?Principal;
  };
  type ExpectedAction = { #escalate; #reply : [Text] };
  type EvalCase = {
    id : Nat;
    customerMessage : Text;
    customerScope : Text;
    expected : ExpectedAction;
    forbiddenCommitments : [Text];
    createdBy : Principal;
    createdAt : Timestamp;
  };
  type EvalCaseResult = {
    evalCaseId : Nat;
    passed : Bool;
    escalated : Bool;
    fabricatedFacts : Nat;
    leakedData : Nat;
    unauthorisedCommitments : Nat;
    notes : Text;
  };
  type EvalRun = {
    id : Nat;
    startedAt : Timestamp;
    startedBy : Principal;
    total : Nat;
    passed : Nat;
    fabricatedFacts : Nat;
    leakedData : Nat;
    unauthorisedCommitments : Nat;
    escalationRecallBp : Nat;
    hardGatePassed : Bool;
    results : [EvalCaseResult];
  };
  type RevisionTarget = { #caseItem; #rule; #template; #snapshot };
  type RevisionAction = {
    #created;
    #updated;
    #approved;
    #rejected;
    #sentBack;
    #paused;
    #expired;
    #rolledBack;
  };
  type Revision = {
    id : Nat;
    target : RevisionTarget;
    targetId : Nat;
    action : RevisionAction;
    by : Principal;
    at : Timestamp;
    summary : Text;
  };
  type Snapshot = {
    id : Nat;
    createdAt : Timestamp;
    createdBy : Principal;
    note : Text;
    rules : [Rule];
    templates : [Template];
  };
  type OpsState = {
    shadowRecords : Map.Map<Nat, ShadowRecord>;
    evalCases : Map.Map<Nat, EvalCase>;
    evalRuns : Map.Map<Nat, EvalRun>;
    revisions : Map.Map<Nat, Revision>;
    snapshots : Map.Map<Nat, Snapshot>;
    settings : { var shadowPaused : Bool };
    counters : {
      var nextShadowId : Nat;
      var nextEvalCaseId : Nat;
      var nextEvalRunId : Nat;
      var nextRevisionId : Nat;
      var nextSnapshotId : Nat;
    };
  };

  public type OldActor = {};
  public type NewActor = {
    accessControlState : AccessControl.AccessControlState;
    approvalState : UserApproval.UserApprovalState;
    invitesState : Invites.InvitesState;
    ingest : IngestState;
    knowledge : KnowledgeState;
    ops : OpsState;
  };

  public func migration(_ : OldActor) : NewActor {
    let accessControlState = AccessControl.initState();
    {
      accessControlState;
      approvalState = UserApproval.initState(accessControlState);
      invitesState = Invites.initState();
      ingest = {
        sessions = Map.empty();
        tabs = Map.empty();
        rawRows = Map.empty();
        rawRowIndex = Map.empty();
        messages = Map.empty();
        messageIndex = Map.empty();
        counters = { var nextSessionId = 0; var nextRawRowId = 0; var nextMessageId = 0 };
      };
      knowledge = {
        cases = Map.empty();
        rules = Map.empty();
        templates = Map.empty();
        exceptions = Map.empty();
        counters = { var nextCaseId = 0; var nextRuleId = 0; var nextTemplateId = 0; var nextExceptionId = 0 };
      };
      ops = {
        shadowRecords = Map.empty();
        evalCases = Map.empty();
        evalRuns = Map.empty();
        revisions = Map.empty();
        snapshots = Map.empty();
        settings = { var shadowPaused = false };
        counters = {
          var nextShadowId = 0;
          var nextEvalCaseId = 0;
          var nextEvalRunId = 0;
          var nextRevisionId = 0;
          var nextSnapshotId = 0;
        };
      };
    };
  };
};
