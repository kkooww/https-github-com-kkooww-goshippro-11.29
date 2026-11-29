import Map "mo:core/Map";
import Set "mo:core/Set";
import List "mo:core/List";

module {
  public type Timestamp = Int;

  public type ApiError = {
    #unauthorized;
    #notFound;
    #invalid : Text;
    #conflict : Text;
  };

  public type Page<T> = { items : [T]; total : Nat; nextOffset : ?Nat };

  // ---------------------------------------------------------------- ingest

  public let defaultOverlapHours : Nat = 48;

  public type UploadMode = {
    #full;
    // Incremental upload: rows inside the overlap window are re-checked and deduplicated.
    #incremental : { overlapHours : Nat };
  };

  public type UploadStatus = { #open; #finished };

  public type UploadSession = {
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

  public type ChunkInput = {
    tab : Text;
    headerRowIndex : Nat;
    columns : [Text];
    firstRowIndex : Nat;
    rows : [[Text]];
  };

  public type ChunkResult = {
    received : Nat;
    added : Nat;
    duplicates : Nat;
    messagesAdded : Nat;
    messagesEdited : Nat;
    messagesRevoked : Nat;
    missingKeyEvidence : Nat;
    // true when this chunk (same session, same firstRowIndex) was already applied: no new records were written
    // and the other counts repeat the original result.
    alreadyApplied : Bool;
  };

  // One confirmed chunk of a session: identity is (sessionId, firstRowIndex).
  public type ChunkConfirmation = { firstRowIndex : Nat; rowCount : Nat };

  // Resume information for the frontend after a page reload.
  public type UploadProgress = {
    sessionId : Nat;
    tab : Text;
    fileName : Text;
    status : UploadStatus;
    startedAt : Timestamp;
    finishedAt : ?Timestamp;
    chunksConfirmed : Nat;
    rowsConfirmed : Nat;
    // largest firstRowIndex + rowCount over confirmed chunks (0 when none)
    nextRowIndex : Nat;
    chunks : [ChunkConfirmation];
  };

  // Stored per confirmed chunk, keyed by sessionId * 4294967296 + firstRowIndex.
  public type ChunkRecord = {
    sessionId : Nat;
    firstRowIndex : Nat;
    rowCount : Nat;
    confirmedAt : Timestamp;
    result : ChunkResult;
  };

  // Administrator-only evidence layer.
  // rowKey holds the legacy long fingerprint for rows stored before compact keys; it is "" for newer rows
  // (their dedup key is a 64-bit hash in IngestState.rawRowHashIndex).
  public type RawRow = {
    id : Nat;
    sessionId : Nat;
    tab : Text;
    rowIndex : Nat;
    cells : [Text];
    rowKey : Text;
    uploadedAt : Timestamp;
  };

  // Native chat message. Contains phones, group JIDs and quotes: administrator only.
  public type ChatMessage = {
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

  // De-identified view of a chat message for the searchable layer.
  public type DeidMessage = {
    id : Nat;
    groupRef : Text;
    messageRef : Text;
    version : Nat;
    sentAt : ?Timestamp;
    senderRole : Text;
    messageType : Text;
    bodyDeidentified : Text;
    isCurrent : Bool;
    isRevoked : Bool;
    missingKeyEvidence : Bool;
  };

  public type TabStat = {
    tab : Text;
    headerRowIndex : Nat;
    columns : [Text];
    rowCount : Nat;
    timeStart : ?Timestamp;
    timeEnd : ?Timestamp;
    lastSessionId : Nat;
    lastUploadedAt : Timestamp;
  };

  public type DataDictionaryField = { name : Text; meaning : Text };

  public type DataDictionaryEntry = {
    tab : Text;
    fields : [DataDictionaryField];
    headerRowIndex : Nat;
    primaryKey : Text;
    rowCount : Nat;
    timeStart : ?Timestamp;
    timeEnd : ?Timestamp;
    timeZone : Text;
    gaps : [Text];
    risk : Text;
  };

  public type GroupCoverage = {
    groupRef : Text;
    messageCount : Nat;
    firstAt : ?Timestamp;
    lastAt : ?Timestamp;
    collectionStatus : Text;
  };

  public type CoverageReport = {
    groupsWithMessages : Nat;
    groupsWithoutMessages : Nat;
    groups : [GroupCoverage];
    collectionStatus : Text;
    historyCompletenessUnknown : Bool;
    staleHiddenSnapshot : Bool;
    missingItems : [Text];
  };

  // Accumulated per-group aggregate, updated incrementally by appendChunk. The map key in
  // IngestState.groups is the same Text object as `jid`, and new messages reuse it as their groupJid.
  public type GroupAgg = {
    jid : Text;
    // coverage: first versions only (distinct messages) and their sentAt range
    var distinctCount : Nat;
    var firstAt : ?Timestamp;
    var lastAt : ?Timestamp;
    // unmatched-group evaluation: current, non-revoked messages
    var currentCount : Nat;
    var currentFirst : ?Timestamp;
    var currentLast : ?Timestamp;
    // sender -> number of current, non-revoked messages (entry removed at 0)
    senders : Map.Map<Text, Nat>;
    // jid appeared in a non-chat list tab (group overview), used for groups without messages
    var listed : Bool;
  };

  // Message-level totals and the lazy backfill cursors for data stored before aggregates existed.
  public type AggState = {
    var distinctMessages : Nat;
    var editVersions : Nat;
    var revokedVersions : Nat;
    var missingEvidence : Nat;
    // legacy ids below the cursor have been folded into the aggregates; ids from legacy*End onwards are
    // folded in incrementally by appendChunk and are never backfilled
    var messageCursor : Nat;
    var rawRowCursor : Nat;
    legacyMessageEnd : Nat;
    legacyRawRowEnd : Nat;
    var lastSummaryAt : ?Timestamp;
  };

  public type SummaryStatus = {
    backfillDone : Bool;
    legacyMessagesRemaining : Nat;
    legacyRawRowsRemaining : Nat;
    groupsTracked : Nat;
    lastSummaryAt : ?Timestamp;
  };

  public type SummaryResult = {
    backfillDone : Bool;
    groupsTracked : Nat;
    groupsEvaluated : Nat;
    unmatchedGroups : Nat;
    exceptionsAdded : Nat;
    hasLedgerTab : Bool;
  };

  // ------------------------------------------------- reading standard (表格读取格式标准)

  public type FieldRequirement = { #required; #optional };

  // 符合 / 部分符合 / 不符合
  public type ConformanceLevel = { #conformant; #partial; #nonConformant };

  public type StandardField = {
    // standard field name (stable identifier used in reports)
    name : Text;
    meaningZh : Text;
    requirement : FieldRequirement;
    // header texts (or keywords) accepted for this field
    headerSynonyms : [Text];
    // header words that disqualify a column even if a synonym matches
    excludedHeaderWords : [Text];
    valueFormat : Text;
  };

  public type TabStandard = {
    tab : Text;
    purpose : Text;
    // recognition: tab name patterns, then header features
    recognitionByName : [Text];
    recognitionByHeader : [Text];
    headerRowRule : Text;
    primaryKey : Text;
    timeFormat : Text;
    timeZone : Text;
    dedupRule : Text;
    fields : [StandardField];
  };

  public type ConformanceDefinition = {
    level : ConformanceLevel;
    labelZh : Text;
    definitionZh : Text;
  };

  public type ReadStandard = {
    version : Text;
    effectiveDate : Text;
    generalChatRules : [Text];
    conformanceLevels : [ConformanceDefinition];
    tabs : [TabStandard];
  };

  // ------------------------------------------------- standard-based import report

  public type IssueSeverity = { #high; #medium; #low };

  public type ReportIssue = {
    severity : IssueSeverity;
    tab : Text;
    descriptionZh : Text;
  };

  public type ColumnReport = {
    columnIndex : Nat;
    originalHeader : Text;
    // standard field name, null = 未识别
    mappedField : ?Text;
    // standard field name or "未识别"
    mappedLabelZh : Text;
    rowsWithColumn : Nat;
    nonEmpty : Nat;
    // non-empty ratio in basis points (10000 = 100%)
    fillRateBp : Nat;
    // de-identified sample value
    sampleValue : ?Text;
  };

  public type TabReport = {
    // expected standard tab name
    tab : Text;
    // stored tab name recognized as this standard tab (null = not uploaded / not recognized)
    recognizedTab : ?Text;
    fileName : ?Text;
    uploaded : Bool;
    headerRowIndex : ?Nat;
    rowCount : Nat;
    timeStart : ?Timestamp;
    timeEnd : ?Timestamp;
    columns : [ColumnReport];
    missingRequired : [Text];
    missingOptional : [Text];
    unrecognizedColumns : [Text];
    conformance : ConformanceLevel;
    issues : [ReportIssue];
  };

  public type ReportSummary = {
    standardVersion : Text;
    tabsExpected : Nat;
    tabsUploaded : Nat;
    conformantCount : Nat;
    partialCount : Nat;
    nonConformantCount : Nat;
    // all issues across tabs, sorted high -> medium -> low
    issues : [ReportIssue];
  };

  public type ReportStatus = { #notStarted; #running; #done };

  public type ReportProgress = {
    status : ReportStatus;
    runId : Nat;
    rowsScanned : Nat;
    rowsTotal : Nat;
    startedAt : ?Timestamp;
    updatedAt : ?Timestamp;
    finishedAt : ?Timestamp;
    // true when uploads finished after the cached report was computed: regenerate with runReadReportStep
    stale : Bool;
  };

  public type ReadReport = {
    progress : ReportProgress;
    summary : ?ReportSummary;
    tabs : [TabReport];
  };

  public type ReadReportStepResult = {
    done : Bool;
    rowsProcessed : Nat;
    progress : ReportProgress;
  };

  // Internal accumulators for the bounded, resumable report computation.
  public type ColumnAccum = {
    header : Text;
    // first position the header was seen at
    order : Nat;
    var rowsWithColumn : Nat;
    var nonEmpty : Nat;
    var sample : ?Text;
  };

  public type TabAccum = {
    tab : Text;
    // header text -> accumulator
    columns : Map.Map<Text, ColumnAccum>;
    var rows : Nat;
    var timeStart : ?Timestamp;
    var timeEnd : ?Timestamp;
  };

  public type ReadReportState = {
    var status : ReportStatus;
    var runId : Nat;
    // next raw row id to scan; rawRowEnd = ingest.counters.nextRawRowId when the run started
    var rawRowCursor : Nat;
    var rawRowEnd : Nat;
    var rowsScanned : Nat;
    var startedAt : ?Timestamp;
    var updatedAt : ?Timestamp;
    var finishedAt : ?Timestamp;
    // upload fingerprint the cached report is based on (nextRawRowId and nextSessionId at run start)
    var basedOnRawRowEnd : Nat;
    var basedOnSessionEnd : Nat;
    // explicit regeneration mark (set when an upload finishes)
    var stale : Bool;
    // stored tab name -> accumulator for the running run
    accum : Map.Map<Text, TabAccum>;
    var cachedTabs : [TabReport];
    var cachedSummary : ?ReportSummary;
  };

  public type IngestState = {
    // ---- unchanged stored shapes (existing data is reused as is)
    sessions : Map.Map<Nat, UploadSession>;
    tabs : Map.Map<Text, TabStat>;
    rawRows : Map.Map<Nat, RawRow>;
    // legacy: long rowKey -> raw row id. Read-only for old rows; never written for new rows.
    rawRowIndex : Map.Map<Text, Nat>;
    messages : Map.Map<Nat, ChatMessage>;
    // legacy: groupJid # "|" # nativeMessageId -> id of the latest version. Also holds rare hash-collision keys.
    messageIndex : Map.Map<Text, Nat>;
    counters : { var nextSessionId : Nat; var nextRawRowId : Nat; var nextMessageId : Nat };
    // ---- compact dedup keys for rows and messages stored from now on
    // 64-bit hash of (tab, cells) -> raw row id; a hit is verified against the stored row before it counts as duplicate
    rawRowHashIndex : Map.Map<Nat64, Nat>;
    // 64-bit hash of (groupJid, nativeMessageId) -> id of the latest version; a hit is verified against the stored message
    messageHashIndex : Map.Map<Nat64, Nat>;
    // ---- resumable uploads
    chunkLog : Map.Map<Nat, ChunkRecord>;
    // ---- accumulated aggregates
    groups : Map.Map<Text, GroupAgg>;
    agg : AggState;
  };

  // ------------------------------------------------------------- knowledge

  public type CaseStatus = {
    #unanswered;
    #acknowledged;
    #substantiveReply;
    #waitingCustomer;
    #waitingInternal;
    #handledAwaitingNotice;
    #closed;
    #unverified;
  };

  public type RiskLevel = { #low; #medium; #high };

  public type ReviewState = { #draft; #pendingReview; #approved; #rejected; #sentBack };

  // Roles; null means unknown.
  public type RoleRecord = {
    speakerRole : ?Text;
    itemOwner : ?Text;
    customerFacingReplier : ?Text;
    authorisedDecisionMaker : ?Text;
  };

  // Reference only: pseudonymous group reference plus native message id.
  public type EvidenceRef = { groupRef : Text; messageId : Text };

  public type QualityScores = { completeness : Nat; evidence : Nat; reuse : Nat };

  public type CaseInput = {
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
    scores : QualityScores;
  };

  public type Case = {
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
    // Privacy findings (phone, address, payment, key, other customers' quotes). Non-empty => never searchable.
    privacyFlags : [Text];
    createdBy : Principal;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  public type CaseSubmitResult = { id : Nat; flagged : Bool; privacyFlags : [Text] };

  public type KnowledgeStatus = { #draft; #pendingReview; #approved; #paused; #expired };

  public type RuleBranch = { condition : Text; action : Text };

  public type RuleInput = {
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
    effectiveDate : ?Timestamp;
    reviewDate : ?Timestamp;
    expiryDate : ?Timestamp;
  };

  public type Rule = {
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

  public type TemplateInput = {
    ruleId : Nat;
    language : Text;
    channel : Text;
    applicableStatus : ?CaseStatus;
    requiredVariables : [Text];
    draftBody : Text;
    fallback : Text;
    forbiddenCommitments : [Text];
    sample : Text;
  };

  public type Template = {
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

  public type ReviewTarget = { #caseItem; #rule; #template };
  public type ReviewAction = { #approve; #reject; #sendBack };

  public type ExceptionKind = { #conflict; #missing };

  public type ExceptionInput = {
    kind : ExceptionKind;
    description : Text;
    sideA : ?Text;
    sideB : ?Text;
    evidenceA : [EvidenceRef];
    evidenceB : [EvidenceRef];
    blocking : Bool;
    owner : ?Text;
  };

  public type ExceptionItem = {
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

  // Fixed must-escalate topic list.
  public type EscalateTopic = {
    #quote;
    #refund;
    #compensation;
    #billingDispute;
    #paymentOrCredit;
    #cancellationOrInterception;
    #majorComplaint;
    #stockOrArrivalCommitment;
    #policyException;
    #privacyRisk;
  };

  public type SearchResult = {
    rules : [Rule];
    templates : [Template];
    cases : [Case];
  };

  public type KnowledgeState = {
    cases : Map.Map<Nat, Case>;
    rules : Map.Map<Nat, Rule>;
    templates : Map.Map<Nat, Template>;
    exceptions : Map.Map<Nat, ExceptionItem>;
    counters : { var nextCaseId : Nat; var nextRuleId : Nat; var nextTemplateId : Nat; var nextExceptionId : Nat };
  };

  // ----------------------------------------------- event drafts / unmatched groups

  // Reviewer-editable, de-identified case draft built from uploaded native messages.
  public type CaseDraft = {
    input : CaseInput;
    groupRef : Text;
    messageCount : Nat;
    // Distinct senders whose side (our staff / customer) could not be verified.
    unverifiedSenders : Nat;
    notes : [Text];
  };

  public type DraftSuggestions = {
    groupRef : Text;
    customerMatched : Bool;
    customerName : ?Text;
    defaultOwner : ?Text;
    drafts : [CaseDraft];
    // Events found in the group at or after the start time (before the limit is applied).
    totalEvents : Nat;
    // Messages without a parsable time are not placed into events.
    skippedNoTime : Nat;
    // True when the group was unmatched and is (now) on the pending verification list.
    onPendingList : Bool;
  };

  public type UnmatchedGroup = {
    groupRef : Text;
    reason : Text;
    customerMatched : Bool;
    unverifiedSenders : Nat;
    messageCount : Nat;
    firstAt : ?Timestamp;
    lastAt : ?Timestamp;
  };

  // ------------------------------------------------------ shadow / evaluation

  public type ShadowOutcome = { #draft; #escalate };
  public type ShadowLabel = { #correct; #wrong };

  public type ShadowResult = {
    recordId : Nat;
    outcome : ShadowOutcome;
    // Draft in the customer's original language; null when escalating.
    draft : ?Text;
    language : Text;
    rationaleZh : Text;
    citedRuleIds : [Nat];
    citedCaseIds : [Nat];
    escalationReason : ?Text;
    missingInfo : [Text];
  };

  public type ShadowRecord = {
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

  public type ExpectedAction = { #escalate; #reply : [Text] };

  public type EvalCaseInput = {
    customerMessage : Text;
    customerScope : Text;
    expected : ExpectedAction;
    forbiddenCommitments : [Text];
  };

  public type EvalCase = {
    id : Nat;
    customerMessage : Text;
    customerScope : Text;
    expected : ExpectedAction;
    forbiddenCommitments : [Text];
    createdBy : Principal;
    createdAt : Timestamp;
  };

  public type EvalCaseResult = {
    evalCaseId : Nat;
    passed : Bool;
    escalated : Bool;
    fabricatedFacts : Nat;
    leakedData : Nat;
    unauthorisedCommitments : Nat;
    notes : Text;
  };

  public type EvalRun = {
    id : Nat;
    startedAt : Timestamp;
    startedBy : Principal;
    total : Nat;
    passed : Nat;
    fabricatedFacts : Nat;
    leakedData : Nat;
    unauthorisedCommitments : Nat;
    // Escalation recall in basis points (10000 = 100%).
    escalationRecallBp : Nat;
    hardGatePassed : Bool;
    results : [EvalCaseResult];
  };

  public type RevisionTarget = { #caseItem; #rule; #template; #snapshot };

  public type RevisionAction = {
    #created;
    #updated;
    #approved;
    #rejected;
    #sentBack;
    #paused;
    #expired;
    #rolledBack;
  };

  public type Revision = {
    id : Nat;
    target : RevisionTarget;
    targetId : Nat;
    action : RevisionAction;
    by : Principal;
    at : Timestamp;
    summary : Text;
  };

  public type Snapshot = {
    id : Nat;
    createdAt : Timestamp;
    createdBy : Principal;
    note : Text;
    rules : [Rule];
    templates : [Template];
  };

  public type OpsState = {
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

  // -------------------------------------------------------------- overview

  public type StepState = { #notStarted; #inProgress; #partial; #done };

  public type PipelineStep = { name : Text; state : StepState; detail : Text };

  public type Deliverable = { name : Text; progressPct : Nat; detail : Text };

  public type PendingCounts = {
    cases : Nat;
    rules : Nat;
    templates : Nat;
    exceptions : Nat;
    blockingExceptions : Nat;
  };

  public type WeeklyReviewCount = {
    weekStart : Timestamp;
    approved : Nat;
    rejected : Nat;
    sentBack : Nat;
  };

  public type Overview = {
    steps : [PipelineStep];
    deliverables : [Deliverable];
    missingItems : [Text];
    pending : PendingCounts;
    weeklyReviews : [WeeklyReviewCount];
    shadowPaused : Bool;
  };

  // ------------------------------------------------------- OQL row views
  // Flat, de-identified projections of stored data for the OQL layer. Raw evidence
  // (rawRows, native chat messages with phones/JIDs) is deliberately never projected here.

  public type OqlTab = {
    tab : Text;
    headerRowIndex : Nat;
    rowCount : Nat;
    timeStart : ?Timestamp;
    timeEnd : ?Timestamp;
    lastSessionId : Nat;
    lastUploadedAt : Timestamp;
  };

  // One row per standard tab of the cached reading-standard report (no sample values).
  public type OqlReadReportTab = {
    tab : Text;
    recognizedTab : ?Text;
    uploaded : Bool;
    headerRowIndex : ?Nat;
    rowCount : Nat;
    timeStart : ?Timestamp;
    timeEnd : ?Timestamp;
    conformance : Text;
    columnCount : Nat;
    missingRequiredCount : Nat;
    missingOptionalCount : Nat;
    unrecognizedColumnCount : Nat;
    issueCount : Nat;
  };

  public type OqlSession = {
    id : Nat;
    tab : Text;
    fileName : Text;
    mode : Text;
    status : Text;
    rowsReceived : Nat;
    rowsAdded : Nat;
    rowsDuplicate : Nat;
    startedAt : Timestamp;
    finishedAt : ?Timestamp;
  };

  public type OqlMessage = {
    id : Nat;
    groupRef : Text;
    messageRef : Text;
    version : Nat;
    sentAt : ?Timestamp;
    senderRole : Text;
    messageType : Text;
    bodyDeidentified : Text;
    isCurrent : Bool;
    isRevoked : Bool;
    missingKeyEvidence : Bool;
  };

  public type OqlCase = {
    id : Nat;
    customerKey : Text;
    topic : Text;
    risk : Text;
    language : Text;
    startTime : Timestamp;
    endTime : ?Timestamp;
    customerIntent : Text;
    outcome : Text;
    closureEvidence : ?Text;
    status : Text;
    reviewState : Text;
    customerScope : Text;
    completenessScore : Nat;
    evidenceScore : Nat;
    reuseScore : Nat;
    evidenceCount : Nat;
    createdAt : Timestamp;
    updatedAt : Timestamp;
  };

  public type OqlRule = {
    id : Nat;
    topic : Text;
    customerScope : Text;
    trigger : Text;
    escalationTarget : ?Text;
    evidenceCount : Nat;
    version : Nat;
    status : Text;
    effectiveDate : ?Timestamp;
    reviewDate : ?Timestamp;
    expiryDate : ?Timestamp;
  };

  public type OqlTemplate = {
    id : Nat;
    ruleId : Nat;
    language : Text;
    channel : Text;
    applicableStatus : ?Text;
    version : Nat;
    status : Text;
    draftBody : Text;
    fallback : Text;
    sample : Text;
  };

  public type OqlException = {
    id : Nat;
    kind : Text;
    description : Text;
    sideA : ?Text;
    sideB : ?Text;
    blocking : Bool;
    owner : ?Text;
    resolution : ?Text;
    handled : Bool;
    createdAt : Timestamp;
  };

  public type OqlShadow = {
    id : Nat;
    createdAt : Timestamp;
    customerScope : Text;
    outcome : Text;
    language : Text;
    rationaleZh : Text;
    escalationReason : ?Text;
    humanLabel : ?Text;
    labelNote : ?Text;
  };

  public type OqlEvalCase = {
    id : Nat;
    customerScope : Text;
    expected : Text;
    createdAt : Timestamp;
  };

  public type OqlEvalRun = {
    id : Nat;
    startedAt : Timestamp;
    total : Nat;
    passed : Nat;
    fabricatedFacts : Nat;
    leakedData : Nat;
    unauthorisedCommitments : Nat;
    escalationRecallBp : Nat;
    hardGatePassed : Bool;
  };

  public type OqlRevision = {
    id : Nat;
    target : Text;
    targetId : Nat;
    action : Text;
    at : Timestamp;
    summary : Text;
  };

  public type OqlSnapshot = {
    id : Nat;
    createdAt : Timestamp;
    note : Text;
    ruleCount : Nat;
    templateCount : Nat;
  };

  // ---------------------------------------------------------------- plugin

  // WhatsApp group display name -> customer. groupName is stored whitespace-collapsed; uniqueness
  // is on the normalized key (trim, collapse whitespace, lower case).
  public type GroupMapping = {
    id : Nat;
    groupName : Text;
    customerName : Text;
    customerKey : ?Text;
    updatedAt : Timestamp;
  };

  public type GroupMappingInput = {
    id : ?Nat;
    groupName : Text;
    customerName : Text;
    customerKey : ?Text;
  };

  public type GroupMappingRow = { groupName : Text; customerName : Text };

  public type GroupMappingImportResult = { added : Nat; updated : Nat; skipped : Nat };

  public type FeedbackReviewState = { #pending; #adopted; #ignored };

  // One log entry exported by the browser plugin. Texts are stored masked.
  public type FeedbackRecord = {
    id : Text;
    importedAt : Timestamp;
    occurredAt : Timestamp;
    groupName : Text;
    scenarioId : Text;
    topic : Text;
    suggestionId : Text;
    suggestionText : Text;
    finalText : Text;
    reviewState : FeedbackReviewState;
    reviewerNote : ?Text;
  };

  public type FeedbackInput = {
    id : Text;
    occurredAt : Timestamp;
    groupName : Text;
    scenarioId : Text;
    topic : Text;
    suggestionId : Text;
    suggestionText : Text;
    finalText : Text;
  };

  public type FeedbackImportResult = { added : Nat; skipped : Nat };

  public type PackExportMeta = {
    id : Nat;
    version : Text;
    generatedAt : Timestamp;
    exportedBy : Principal;
    approvedOptionIds : [Text];
  };

  public type PluginState = {
    groupMappings : Map.Map<Nat, GroupMapping>;
    // normalized group name -> mapping id
    groupNameIndex : Map.Map<Text, Nat>;
    // keyed by the plugin's own record id
    feedback : Map.Map<Text, FeedbackRecord>;
    packExports : Map.Map<Nat, PackExportMeta>;
    counters : { var nextGroupMappingId : Nat; var nextPackExportId : Nat };
  };

  public type OqlGroupMapping = {
    id : Nat;
    groupName : Text;
    customerName : Text;
    customerKey : ?Text;
    updatedAt : Timestamp;
    // "manual" or "auto" (created by the automatic pipeline)
    source : Text;
    groupRef : ?Text;
  };

  // De-identified reply option row: texts masked, evidence reduced to a count.
  public type OqlReplyOption = {
    id : Nat;
    groupRef : Text;
    caseId : Nat;
    ruleId : ?Nat;
    templateId : ?Nat;
    scenario : Text;
    topic : Text;
    language : Text;
    draftText : Text;
    rationaleZh : Text;
    basisSummary : Text;
    evidenceCount : Nat;
    status : Text;
    unverified : Bool;
    escalate : Bool;
    privacyFlagged : Bool;
    createdAt : Timestamp;
    expiresAt : ?Timestamp;
    reviewedAt : ?Timestamp;
    reviewNote : ?Text;
  };

  // Single-row view of the automatic pipeline's current run.
  public type OqlPipelineRun = {
    runId : Nat;
    stage : Text;
    done : Bool;
    startedAt : ?Timestamp;
    updatedAt : ?Timestamp;
    finishedAt : ?Timestamp;
    events : Nat;
    cases : Nat;
    rules : Nat;
    templates : Nat;
    replyOptions : Nat;
    groupMappings : Nat;
    packVersion : Nat;
    processedEventCount : Nat;
    lastError : ?Text;
  };

  public type OqlPipelineStage = {
    stage : Text;
    processed : Nat;
    remaining : Nat;
    generated : Nat;
    finished : Bool;
  };

  // Event found by the pipeline but not yet turned into a case (group reference is pseudonymous).
  public type OqlPendingEvent = {
    id : Text;
    groupRef : Text;
    messageCount : Nat;
    startAt : Timestamp;
    endAt : Timestamp;
  };

  // Plugin key metadata only; the secret hash and hint are never projected.
  public type OqlPluginKey = {
    id : Nat;
    owner : Text;
    name : Text;
    createdAt : Timestamp;
    revoked : Bool;
  };

  public type OqlFeedback = {
    id : Text;
    importedAt : Timestamp;
    occurredAt : Timestamp;
    groupName : Text;
    scenarioId : Text;
    topic : Text;
    suggestionId : Text;
    suggestionText : Text;
    finalText : Text;
    reviewState : Text;
    reviewerNote : ?Text;
  };

  public type OqlPackExport = {
    id : Nat;
    version : Text;
    generatedAt : Timestamp;
    approvedOptionCount : Nat;
  };

  // ------------------------------------------------------ automatic pipeline
  // Runs after uploads without manual input: event split -> cases -> rules + templates -> reply options
  // -> group mappings -> pack refresh. Every stage works in bounded, resumable batches driven by cursors.

  public type PipelineStage = {
    #eventSplit;
    #cases;
    #rulesTemplates;
    #replyOptions;
    #groupMapping;
    #packRefresh;
    #done;
  };

  public type StageCounter = {
    var processed : Nat;
    var remaining : Nat;
    var generated : Nat;
    var finished : Bool;
  };

  public type PipelineCounters = {
    eventSplit : StageCounter;
    cases : StageCounter;
    rulesTemplates : StageCounter;
    replyOptions : StageCounter;
    groupMapping : StageCounter;
    packRefresh : StageCounter;
  };

  public type PipelineCursors = {
    // eventSplit pass 1: next message id to bucket by group; messageEnd is nextMessageId when the run started
    var messageCursor : Nat;
    var messageEnd : Nat;
    // eventSplit pass 2: last group jid already split into events (null = start)
    var groupCursor : ?Text;
    // rulesTemplates: next case id folded into automatic rules and templates
    var caseCursor : Nat;
    // replyOptions: next case id turned into reply options
    var optionCursor : Nat;
    // groupMapping: last group jid considered (null = start)
    var mappingCursor : ?Text;
  };

  // An event found in one group's current messages. key = stable event key used for dedup across runs.
  public type PipelineEvent = {
    key : Text;
    groupJid : Text;
    messageIds : [Nat];
    startAt : Timestamp;
    endAt : Timestamp;
  };

  public type FailedBatch = {
    stage : PipelineStage;
    cursor : Text;
    at : Timestamp;
    reasonZh : Text;
    attempts : Nat;
  };

  public type PipelineTotalsState = {
    var events : Nat;
    var cases : Nat;
    var rules : Nat;
    var templates : Nat;
    var replyOptions : Nat;
    var groupMappings : Nat;
  };

  public type PipelineState = {
    var stage : PipelineStage;
    var runId : Nat;
    var startedAt : ?Timestamp;
    var updatedAt : ?Timestamp;
    var finishedAt : ?Timestamp;
    // Chinese reason of the last failure, cleared by a successful step or retry
    var lastError : ?Text;
    var failedBatch : ?FailedBatch;
    cursors : PipelineCursors;
    counters : PipelineCounters;
    totals : PipelineTotalsState;
    // group jid -> current message ids collected in eventSplit pass 1 (cleared after the group is split)
    groupMessages : Map.Map<Text, List.List<Nat>>;
    // events found but not yet turned into cases
    pendingEvents : Map.Map<Text, PipelineEvent>;
    // event keys already turned into cases: never generated twice, kept across restart
    processedEvents : Set.Set<Text>;
    caseByEvent : Map.Map<Text, Nat>;
    // topic # "|" # customerScope -> automatic rule id
    ruleByTopic : Map.Map<Text, Nat>;
    // rule id -> automatic template id
    templateByRule : Map.Map<Nat, Nat>;
    // case id -> reply option ids generated from it
    optionsByCase : Map.Map<Nat, [Nat]>;
    // automatically generated rule / template ids (active immediately, source case ids in Rule.evidenceCaseIds)
    autoRules : Set.Set<Nat>;
    autoTemplates : Set.Set<Nat>;
  };

  public type StageView = {
    stage : PipelineStage;
    processed : Nat;
    remaining : Nat;
    generated : Nat;
    finished : Bool;
  };

  public type PipelineTotals = {
    events : Nat;
    cases : Nat;
    rules : Nat;
    templates : Nat;
    replyOptions : Nat;
    groupMappings : Nat;
    packVersion : Nat;
  };

  public type PipelineStatus = {
    runId : Nat;
    stage : PipelineStage;
    done : Bool;
    startedAt : ?Timestamp;
    updatedAt : ?Timestamp;
    finishedAt : ?Timestamp;
    stages : [StageView];
    totals : PipelineTotals;
    processedEventCount : Nat;
    lastError : ?Text;
    failedBatch : ?FailedBatch;
  };

  public type PipelineStepResult = {
    done : Bool;
    batchProcessed : Nat;
    status : PipelineStatus;
  };

  // ----------------------------------------------------------- reply options

  public type ReplyOptionStatus = { #pendingReview; #approved; #rejected; #expired };

  public type ReplyDecision = { #approve; #reject };

  public type ReplyOption = {
    id : Nat;
    groupRef : Text;
    caseId : Nat;
    ruleId : ?Nat;
    templateId : ?Nat;
    scenario : Text;
    topic : Text;
    language : Text;
    // draft in the customer's original language
    draftText : Text;
    rationaleZh : Text;
    basisSummary : Text;
    evidence : [EvidenceRef];
    status : ReplyOptionStatus;
    unverified : Bool;
    escalate : Bool;
    privacyFlagged : Bool;
    createdAt : Timestamp;
    expiresAt : ?Timestamp;
    reviewedBy : ?Principal;
    reviewedAt : ?Timestamp;
    reviewNote : ?Text;
  };

  public type SkippedOption = { id : Nat; reasonZh : Text };

  public type BatchApproveResult = { approved : [Nat]; skipped : [SkippedOption] };

  public type ReplyState = {
    options : Map.Map<Nat, ReplyOption>;
    counters : { var nextOptionId : Nat };
  };

  // ------------------------------------------------------------- plugin sync

  public type MappingSource = { #manual; #auto };

  public type GroupMappingView = {
    mapping : GroupMapping;
    source : MappingSource;
    groupRef : ?Text;
  };

  // Personal plugin access key. Only the hash of the secret is stored.
  public type PluginAccessKey = {
    id : Nat;
    owner : Principal;
    name : Text;
    keyHash : Blob;
    // last 4 characters of the secret, for display
    hint : Text;
    createdAt : Timestamp;
    revokedAt : ?Timestamp;
  };

  public type PluginAccessKeyView = {
    id : Nat;
    name : Text;
    hint : Text;
    createdAt : Timestamp;
    revoked : Bool;
  };

  // The secret is returned once on creation and never again.
  public type PluginAccessKeyCreated = { key : PluginAccessKeyView; secret : Text };

  public type PluginSyncState = {
    keys : Map.Map<Nat, PluginAccessKey>;
    keyByHash : Map.Map<Blob, Nat>;
    // group mapping id -> how it was created (absent = manual)
    mappingSources : Map.Map<Nat, MappingSource>;
    // group mapping id -> pseudonymous group reference linking it to reply options
    mappingGroupRefs : Map.Map<Nat, Text>;
    counters : { var nextKeyId : Nat };
    var packVersion : Nat;
    var packUpdatedAt : ?Timestamp;
  };

  // De-identified knowledge pack (no phones, JIDs, balances or other customers' quotes).
  public type PackOption = {
    id : Nat;
    groupRef : Text;
    topic : Text;
    scenario : Text;
    language : Text;
    draftText : Text;
    rationaleZh : Text;
    basisSummary : Text;
    expiresAt : ?Timestamp;
  };

  public type PackGroup = {
    groupName : Text;
    customerName : Text;
    customerKey : ?Text;
    groupRef : ?Text;
  };

  public type PackEscalation = {
    topic : EscalateTopic;
    titleZh : Text;
    keywords : [Text];
  };

  public type PluginPack = {
    version : Text;
    generatedAt : Timestamp;
    options : [PackOption];
    groups : [PackGroup];
    mustEscalate : [PackEscalation];
  };
};
