import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export type ApiError = {
    __kind__: "conflict";
    conflict: string;
} | {
    __kind__: "invalid";
    invalid: string;
} | {
    __kind__: "notFound";
    notFound: null;
} | {
    __kind__: "unauthorized";
    unauthorized: null;
};
export interface BatchApproveResult {
    skipped: Array<SkippedOption>;
    approved: Array<bigint>;
}
export interface Case {
    id: bigint;
    reviewState: ReviewState;
    startTime: Timestamp;
    status: CaseStatus;
    topic: string;
    endTime?: Timestamp;
    customerIntent: string;
    scores: QualityScores;
    createdAt: Timestamp;
    createdBy: Principal;
    risk: RiskLevel;
    tags: Array<string>;
    customerKey: string;
    language: string;
    replyPoints: Array<string>;
    updatedAt: Timestamp;
    evidence: Array<EvidenceRef>;
    internalActions: Array<string>;
    knownFacts: Array<string>;
    closureEvidence?: string;
    outcome: string;
    customerScope: string;
    roles: RoleRecord;
    privacyFlags: Array<string>;
}
export interface CaseDraft {
    unverifiedSenders: bigint;
    groupRef: string;
    notes: Array<string>;
    messageCount: bigint;
    input: CaseInput;
}
export interface CaseInput {
    startTime: Timestamp;
    status: CaseStatus;
    topic: string;
    endTime?: Timestamp;
    customerIntent: string;
    scores: QualityScores;
    risk: RiskLevel;
    tags: Array<string>;
    customerKey: string;
    language: string;
    replyPoints: Array<string>;
    evidence: Array<EvidenceRef>;
    internalActions: Array<string>;
    knownFacts: Array<string>;
    closureEvidence?: string;
    outcome: string;
    customerScope: string;
    roles: RoleRecord;
}
export interface CaseSubmitResult {
    id: bigint;
    flagged: boolean;
    privacyFlags: Array<string>;
}
export interface Cell {
    value: Value;
    name: string;
}
export interface ChatMessage {
    id: bigint;
    isRevoked: boolean;
    body: string;
    rawRowId: bigint;
    nativeMessageId: string;
    sender: string;
    sentAt?: Timestamp;
    version: bigint;
    messageType: string;
    groupJid: string;
    previousVersionId?: bigint;
    sessionId: bigint;
    isCurrent: boolean;
    missingKeyEvidence: boolean;
}
export interface ChunkConfirmation {
    firstRowIndex: bigint;
    rowCount: bigint;
}
export interface ChunkInput {
    tab: string;
    rows: Array<Array<string>>;
    firstRowIndex: bigint;
    headerRowIndex: bigint;
    columns: Array<string>;
}
export interface ChunkResult {
    added: bigint;
    messagesRevoked: bigint;
    messagesEdited: bigint;
    duplicates: bigint;
    alreadyApplied: boolean;
    received: bigint;
    messagesAdded: bigint;
    missingKeyEvidence: bigint;
}
export interface ColumnReport {
    mappedField?: string;
    rowsWithColumn: bigint;
    originalHeader: string;
    sampleValue?: string;
    columnIndex: bigint;
    mappedLabelZh: string;
    nonEmpty: bigint;
    fillRateBp: bigint;
}
export interface ConformanceDefinition {
    labelZh: string;
    definitionZh: string;
    level: ConformanceLevel;
}
export interface CoverageReport {
    groups: Array<GroupCoverage>;
    groupsWithoutMessages: bigint;
    collectionStatus: string;
    groupsWithMessages: bigint;
    missingItems: Array<string>;
    staleHiddenSnapshot: boolean;
    historyCompletenessUnknown: boolean;
}
export interface DataDictionaryEntry {
    tab: string;
    timeStart?: Timestamp;
    gaps: Array<string>;
    risk: string;
    fields: Array<DataDictionaryField>;
    timeEnd?: Timestamp;
    headerRowIndex: bigint;
    timeZone: string;
    rowCount: bigint;
    primaryKey: string;
}
export interface DataDictionaryField {
    meaning: string;
    name: string;
}
export interface DeidMessage {
    id: bigint;
    isRevoked: boolean;
    sentAt?: Timestamp;
    version: bigint;
    messageType: string;
    groupRef: string;
    senderRole: string;
    isCurrent: boolean;
    messageRef: string;
    missingKeyEvidence: boolean;
    bodyDeidentified: string;
}
export interface Deliverable {
    name: string;
    detail: string;
    progressPct: bigint;
}
export interface DraftSuggestions {
    customerName?: string;
    onPendingList: boolean;
    skippedNoTime: bigint;
    totalEvents: bigint;
    customerMatched: boolean;
    groupRef: string;
    drafts: Array<CaseDraft>;
    defaultOwner?: string;
}
export type Error_ = {
    __kind__: "FrontendOriginsNotConfigured";
    FrontendOriginsNotConfigured: null;
} | {
    __kind__: "MixedSsoSources";
    MixedSsoSources: {
        otherKeys: Array<string>;
        ssoKeys: Array<string>;
    };
} | {
    __kind__: "Stale";
    Stale: {
        ageNs: bigint;
    };
} | {
    __kind__: "MalformedCandid";
    MalformedCandid: null;
} | {
    __kind__: "AmbiguousAttribute";
    AmbiguousAttribute: {
        field: string;
        sources: Array<string>;
    };
} | {
    __kind__: "NoAttributes";
    NoAttributes: null;
} | {
    __kind__: "UnknownNonce";
    UnknownNonce: null;
} | {
    __kind__: "UntrustedSsoSource";
    UntrustedSsoSource: {
        domain: string;
    };
} | {
    __kind__: "MissingField";
    MissingField: string;
} | {
    __kind__: "FrontendOriginMismatch";
    FrontendOriginMismatch: {
        got: string;
        expected: Array<string>;
    };
};
export interface EvalCase {
    id: bigint;
    expected: ExpectedAction;
    createdAt: Timestamp;
    createdBy: Principal;
    customerMessage: string;
    forbiddenCommitments: Array<string>;
    customerScope: string;
}
export interface EvalCaseInput {
    expected: ExpectedAction;
    customerMessage: string;
    forbiddenCommitments: Array<string>;
    customerScope: string;
}
export interface EvalCaseResult {
    fabricatedFacts: bigint;
    escalated: boolean;
    evalCaseId: bigint;
    unauthorisedCommitments: bigint;
    leakedData: bigint;
    notes: string;
    passed: boolean;
}
export interface EvalRun {
    id: bigint;
    startedAt: Timestamp;
    startedBy: Principal;
    total: bigint;
    fabricatedFacts: bigint;
    escalationRecallBp: bigint;
    unauthorisedCommitments: bigint;
    results: Array<EvalCaseResult>;
    leakedData: bigint;
    hardGatePassed: boolean;
    passed: bigint;
}
export interface EvidenceRef {
    messageId: string;
    groupRef: string;
}
export interface ExceptionInput {
    evidenceA: Array<EvidenceRef>;
    evidenceB: Array<EvidenceRef>;
    blocking: boolean;
    owner?: string;
    kind: ExceptionKind;
    description: string;
    sideA?: string;
    sideB?: string;
}
export interface ExceptionItem {
    id: bigint;
    evidenceA: Array<EvidenceRef>;
    evidenceB: Array<EvidenceRef>;
    blocking: boolean;
    owner?: string;
    handled: boolean;
    kind: ExceptionKind;
    createdAt: Timestamp;
    description: string;
    resolution?: string;
    sideA?: string;
    sideB?: string;
}
export type ExpectedAction = {
    __kind__: "reply";
    reply: Array<string>;
} | {
    __kind__: "escalate";
    escalate: null;
};
export interface FailedBatch {
    at: Timestamp;
    reasonZh: string;
    cursor: string;
    attempts: bigint;
    stage: PipelineStage;
}
export interface FeedbackImportResult {
    added: bigint;
    skipped: bigint;
}
export interface FeedbackInput {
    id: string;
    suggestionId: string;
    topic: string;
    scenarioId: string;
    suggestionText: string;
    occurredAt: Timestamp;
    finalText: string;
    groupName: string;
}
export interface FeedbackRecord {
    id: string;
    reviewState: FeedbackReviewState;
    suggestionId: string;
    topic: string;
    scenarioId: string;
    suggestionText: string;
    importedAt: Timestamp;
    reviewerNote?: string;
    occurredAt: Timestamp;
    finalText: string;
    groupName: string;
}
export interface GroupCoverage {
    lastAt?: Timestamp;
    firstAt?: Timestamp;
    collectionStatus: string;
    groupRef: string;
    messageCount: bigint;
}
export interface GroupMapping {
    id: bigint;
    customerName: string;
    customerKey?: string;
    updatedAt: Timestamp;
    groupName: string;
}
export interface GroupMappingImportResult {
    added: bigint;
    skipped: bigint;
    updated: bigint;
}
export interface GroupMappingInput {
    id?: bigint;
    customerName: string;
    customerKey?: string;
    groupName: string;
}
export interface GroupMappingRow {
    customerName: string;
    groupName: string;
}
export interface GroupMappingView {
    source: MappingSource;
    mapping: GroupMapping;
    groupRef?: string;
}
export type HeaderField = [string, string];
export interface InviteInfo {
    expiresAt?: Time;
    revoked: boolean;
    code: string;
    name: string;
    createdAt: Time;
    createdBy: Principal;
    redemptions: Array<Redemption>;
    maxUses?: bigint;
}
export interface Overview {
    pending: PendingCounts;
    shadowPaused: boolean;
    steps: Array<PipelineStep>;
    weeklyReviews: Array<WeeklyReviewCount>;
    deliverables: Array<Deliverable>;
    missingItems: Array<string>;
}
export interface PackEscalation {
    topic: EscalateTopic;
    keywords: Array<string>;
    titleZh: string;
}
export interface PackExportMeta {
    id: bigint;
    generatedAt: Timestamp;
    approvedOptionIds: Array<string>;
    exportedBy: Principal;
    version: string;
}
export interface PackGroup {
    customerName: string;
    customerKey?: string;
    groupRef?: string;
    groupName: string;
}
export interface PackOption {
    id: bigint;
    topic: string;
    expiresAt?: Timestamp;
    draftText: string;
    rationaleZh: string;
    language: string;
    groupRef: string;
    scenario: string;
    basisSummary: string;
}
export interface Page {
    total: bigint;
    nextOffset?: bigint;
    items: Array<Template>;
}
export interface Page_1 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<Snapshot>;
}
export interface Page_10 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<EvalRun>;
}
export interface Page_11 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<EvalCase>;
}
export interface Page_12 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<Case>;
}
export interface Page_13 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<RawRow>;
}
export interface Page_14 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<ChatMessage>;
}
export interface Page_15 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<DeidMessage>;
}
export interface Page_2 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<ShadowRecord>;
}
export interface Page_3 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<Rule>;
}
export interface Page_4 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<Revision>;
}
export interface Page_5 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<ReplyOption>;
}
export interface Page_6 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<GroupMapping>;
}
export interface Page_7 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<GroupMappingView>;
}
export interface Page_8 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<FeedbackRecord>;
}
export interface Page_9 {
    total: bigint;
    nextOffset?: bigint;
    items: Array<ExceptionItem>;
}
export interface PendingCounts {
    templates: bigint;
    exceptions: bigint;
    cases: bigint;
    blockingExceptions: bigint;
    rules: bigint;
}
export interface PipelineStatus {
    stages: Array<StageView>;
    startedAt?: Timestamp;
    done: boolean;
    failedBatch?: FailedBatch;
    updatedAt?: Timestamp;
    stage: PipelineStage;
    totals: PipelineTotals;
    lastError?: string;
    processedEventCount: bigint;
    finishedAt?: Timestamp;
    runId: bigint;
}
export interface PipelineStep {
    name: string;
    detail: string;
    state: StepState;
}
export interface PipelineStepResult {
    status: PipelineStatus;
    batchProcessed: bigint;
    done: boolean;
}
export interface PipelineTotals {
    packVersion: bigint;
    templates: bigint;
    cases: bigint;
    events: bigint;
    groupMappings: bigint;
    rules: bigint;
    replyOptions: bigint;
}
export interface PluginAccessKeyCreated {
    key: PluginAccessKeyView;
    secret: string;
}
export interface PluginAccessKeyView {
    id: bigint;
    revoked: boolean;
    hint: string;
    name: string;
    createdAt: Timestamp;
}
export interface PluginPack {
    groups: Array<PackGroup>;
    generatedAt: Timestamp;
    version: string;
    mustEscalate: Array<PackEscalation>;
    options: Array<PackOption>;
}
export interface QualityScores {
    evidence: bigint;
    completeness: bigint;
    reuse: bigint;
}
export interface RawRow {
    id: bigint;
    tab: string;
    cells: Array<string>;
    rowIndex: bigint;
    sessionId: bigint;
    rowKey: string;
    uploadedAt: Timestamp;
}
export interface ReadReport {
    tabs: Array<TabReport>;
    summary?: ReportSummary;
    progress: ReportProgress;
}
export interface ReadReportStepResult {
    done: boolean;
    rowsProcessed: bigint;
    progress: ReportProgress;
}
export interface ReadStandard {
    tabs: Array<TabStandard>;
    generalChatRules: Array<string>;
    version: string;
    conformanceLevels: Array<ConformanceDefinition>;
    effectiveDate: string;
}
export interface Redemption {
    at: Time;
    user: Principal;
}
export interface ReplyOption {
    id: bigint;
    status: ReplyOptionStatus;
    topic: string;
    expiresAt?: Timestamp;
    ruleId?: bigint;
    templateId?: bigint;
    createdAt: Timestamp;
    reviewNote?: string;
    draftText: string;
    rationaleZh: string;
    reviewedAt?: Timestamp;
    reviewedBy?: Principal;
    language: string;
    evidence: Array<EvidenceRef>;
    groupRef: string;
    unverified: boolean;
    caseId: bigint;
    privacyFlagged: boolean;
    scenario: string;
    basisSummary: string;
    escalate: boolean;
}
export interface ReportIssue {
    tab: string;
    descriptionZh: string;
    severity: IssueSeverity;
}
export interface ReportProgress {
    status: ReportStatus;
    startedAt?: Timestamp;
    updatedAt?: Timestamp;
    stale: boolean;
    rowsTotal: bigint;
    rowsScanned: bigint;
    finishedAt?: Timestamp;
    runId: bigint;
}
export interface ReportSummary {
    partialCount: bigint;
    tabsExpected: bigint;
    conformantCount: bigint;
    issues: Array<ReportIssue>;
    tabsUploaded: bigint;
    standardVersion: string;
    nonConformantCount: bigint;
}
export interface Request {
    url: string;
    method: string;
    body: Uint8Array;
    headers: Array<HeaderField>;
    certificate_version?: number;
}
export interface Response {
    body: Uint8Array;
    headers: Array<HeaderField>;
    upgrade?: boolean;
    streaming_strategy?: StreamingStrategy;
    status_code: number;
}
export type Result = {
    __kind__: "ok";
    ok: GroupMapping;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_1 = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_10 = {
    __kind__: "ok";
    ok: FeedbackRecord;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_11 = {
    __kind__: "ok";
    ok: PipelineStatus;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_12 = {
    __kind__: "ok";
    ok: PackExportMeta;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_13 = {
    __kind__: "ok";
    ok: GroupMappingImportResult;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_14 = {
    __kind__: "ok";
    ok: FeedbackImportResult;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_15 = {
    __kind__: "ok";
    ok: PluginPack;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_16 = {
    __kind__: "ok";
    ok: UploadSession;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_17 = {
    __kind__: "ok";
    ok: bigint;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_18 = {
    __kind__: "ok";
    ok: PluginAccessKeyCreated;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_19 = {
    __kind__: "ok";
    ok: {
        done: boolean;
        removed: bigint;
    };
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_2 = {
    __kind__: "ok";
    ok: CaseSubmitResult;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_20 = {
    __kind__: "ok";
    ok: BatchApproveResult;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_21 = {
    __kind__: "ok";
    ok: ChunkResult;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_22 = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: Error_;
};
export type Result_3 = {
    __kind__: "ok";
    ok: DraftSuggestions;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_4 = {
    __kind__: "ok";
    ok: ShadowResult;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_5 = {
    __kind__: "ok";
    ok: ReadReportStepResult;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_6 = {
    __kind__: "ok";
    ok: PipelineStepResult;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_7 = {
    __kind__: "ok";
    ok: EvalRun;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_8 = {
    __kind__: "ok";
    ok: SummaryResult;
} | {
    __kind__: "err";
    err: ApiError;
};
export type Result_9 = {
    __kind__: "ok";
    ok: ReplyOption;
} | {
    __kind__: "err";
    err: ApiError;
};
export interface Result__1 {
    hasMore: boolean;
    rows: Array<Array<Cell>>;
}
export interface Revision {
    at: Timestamp;
    by: Principal;
    id: bigint;
    action: RevisionAction;
    summary: string;
    target: RevisionTarget;
    targetId: bigint;
}
export interface RoleRecord {
    itemOwner?: string;
    authorisedDecisionMaker?: string;
    customerFacingReplier?: string;
    speakerRole?: string;
}
export interface Rule {
    id: bigint;
    status: KnowledgeStatus;
    topic: string;
    trigger: string;
    allowedWording: Array<string>;
    expiryDate?: Timestamp;
    reviewDate?: Timestamp;
    version: bigint;
    evidenceCaseIds: Array<bigint>;
    approver?: Principal;
    requiredChecks: Array<string>;
    missingInfoHandling: string;
    branches: Array<RuleBranch>;
    escalationTarget?: string;
    customerScope: string;
    effectiveDate?: Timestamp;
    forbiddenWording: Array<string>;
}
export interface RuleBranch {
    action: string;
    condition: string;
}
export interface RuleInput {
    topic: string;
    trigger: string;
    allowedWording: Array<string>;
    expiryDate?: Timestamp;
    reviewDate?: Timestamp;
    evidenceCaseIds: Array<bigint>;
    requiredChecks: Array<string>;
    missingInfoHandling: string;
    branches: Array<RuleBranch>;
    escalationTarget?: string;
    customerScope: string;
    effectiveDate?: Timestamp;
    forbiddenWording: Array<string>;
}
export interface SearchResult {
    templates: Array<Template>;
    cases: Array<Case>;
    rules: Array<Rule>;
}
export interface ShadowRecord {
    id: bigint;
    result: ShadowResult;
    createdAt: Timestamp;
    createdBy: Principal;
    labelNote?: string;
    customerMessage: string;
    humanLabel?: ShadowLabel;
    customerScope: string;
    labelledBy?: Principal;
}
export interface ShadowResult {
    citedCaseIds: Array<bigint>;
    escalationReason?: string;
    rationaleZh: string;
    language: string;
    citedRuleIds: Array<bigint>;
    recordId: bigint;
    missingInfo: Array<string>;
    outcome: ShadowOutcome;
    draft?: string;
}
export interface SkippedOption {
    id: bigint;
    reasonZh: string;
}
export interface Snapshot {
    id: bigint;
    templates: Array<Template>;
    note: string;
    createdAt: Timestamp;
    createdBy: Principal;
    rules: Array<Rule>;
}
export interface StageView {
    stage: PipelineStage;
    generated: bigint;
    finished: boolean;
    remaining: bigint;
    processed: bigint;
}
export interface StandardField {
    headerSynonyms: Array<string>;
    name: string;
    excludedHeaderWords: Array<string>;
    requirement: FieldRequirement;
    meaningZh: string;
    valueFormat: string;
}
export interface StreamingCallbackHttpResponse {
    token?: StreamingCallbackToken;
    body: Uint8Array;
}
export interface StreamingCallbackToken {
    key: string;
    sha256?: Uint8Array;
    index: bigint;
    content_encoding: string;
}
export type StreamingStrategy = {
    __kind__: "Callback";
    Callback: {
        token: StreamingCallbackToken;
        callback: [Principal, string];
    };
};
export interface SummaryResult {
    exceptionsAdded: bigint;
    groupsTracked: bigint;
    groupsEvaluated: bigint;
    backfillDone: boolean;
    unmatchedGroups: bigint;
    hasLedgerTab: boolean;
}
export interface SummaryStatus {
    legacyMessagesRemaining: bigint;
    lastSummaryAt?: Timestamp;
    groupsTracked: bigint;
    legacyRawRowsRemaining: bigint;
    backfillDone: boolean;
}
export interface TabReport {
    tab: string;
    missingRequired: Array<string>;
    timeStart?: Timestamp;
    conformance: ConformanceLevel;
    unrecognizedColumns: Array<string>;
    fileName?: string;
    missingOptional: Array<string>;
    issues: Array<ReportIssue>;
    uploaded: boolean;
    timeEnd?: Timestamp;
    headerRowIndex?: bigint;
    recognizedTab?: string;
    rowCount: bigint;
    columns: Array<ColumnReport>;
}
export interface TabStandard {
    tab: string;
    headerRowRule: string;
    fields: Array<StandardField>;
    timeFormat: string;
    recognitionByName: Array<string>;
    dedupRule: string;
    purpose: string;
    timeZone: string;
    primaryKey: string;
    recognitionByHeader: Array<string>;
}
export interface TabStat {
    tab: string;
    timeStart?: Timestamp;
    lastUploadedAt: Timestamp;
    lastSessionId: bigint;
    timeEnd?: Timestamp;
    headerRowIndex: bigint;
    rowCount: bigint;
    columns: Array<string>;
}
export interface Template {
    id: bigint;
    status: KnowledgeStatus;
    sample: string;
    fallback: string;
    ruleId: bigint;
    draftBody: string;
    applicableStatus?: CaseStatus;
    language: string;
    version: bigint;
    requiredVariables: Array<string>;
    forbiddenCommitments: Array<string>;
    channel: string;
}
export interface TemplateInput {
    sample: string;
    fallback: string;
    ruleId: bigint;
    draftBody: string;
    applicableStatus?: CaseStatus;
    language: string;
    requiredVariables: Array<string>;
    forbiddenCommitments: Array<string>;
    channel: string;
}
export type Time = bigint;
export type Timestamp = bigint;
export interface UnmatchedGroup {
    unverifiedSenders: bigint;
    lastAt?: Timestamp;
    firstAt?: Timestamp;
    customerMatched: boolean;
    groupRef: string;
    messageCount: bigint;
    reason: string;
}
export type UploadMode = {
    __kind__: "full";
    full: null;
} | {
    __kind__: "incremental";
    incremental: {
        overlapHours: bigint;
    };
};
export interface UploadProgress {
    tab: string;
    status: UploadStatus;
    nextRowIndex: bigint;
    startedAt: Timestamp;
    rowsConfirmed: bigint;
    fileName: string;
    chunksConfirmed: bigint;
    sessionId: bigint;
    chunks: Array<ChunkConfirmation>;
    finishedAt?: Timestamp;
}
export interface UploadSession {
    id: bigint;
    tab: string;
    status: UploadStatus;
    rowsReceived: bigint;
    startedAt: Timestamp;
    startedBy: Principal;
    rowsDuplicate: bigint;
    mode: UploadMode;
    fileName: string;
    rowsAdded: bigint;
    finishedAt?: Timestamp;
    headerRowIndex?: bigint;
    columns: Array<string>;
}
export interface UserApprovalInfo {
    status: ApprovalStatus;
    principal: Principal;
}
export type Value = {
    __kind__: "int";
    int: bigint;
} | {
    __kind__: "nat";
    nat: bigint;
} | {
    __kind__: "float";
    float: number;
} | {
    __kind__: "bool";
    bool: boolean;
} | {
    __kind__: "null";
    null: null;
} | {
    __kind__: "text";
    text: string;
};
export interface WeeklyReviewCount {
    sentBack: bigint;
    approved: bigint;
    rejected: bigint;
    weekStart: Timestamp;
}
export enum ApprovalStatus {
    pending = "pending",
    approved = "approved",
    rejected = "rejected"
}
export enum CaseStatus {
    closed = "closed",
    handledAwaitingNotice = "handledAwaitingNotice",
    acknowledged = "acknowledged",
    unverified = "unverified",
    substantiveReply = "substantiveReply",
    waitingInternal = "waitingInternal",
    waitingCustomer = "waitingCustomer",
    unanswered = "unanswered"
}
export enum ConformanceLevel {
    nonConformant = "nonConformant",
    conformant = "conformant",
    partial = "partial"
}
export enum EscalateTopic {
    compensation = "compensation",
    privacyRisk = "privacyRisk",
    billingDispute = "billingDispute",
    stockOrArrivalCommitment = "stockOrArrivalCommitment",
    cancellationOrInterception = "cancellationOrInterception",
    quote = "quote",
    policyException = "policyException",
    paymentOrCredit = "paymentOrCredit",
    majorComplaint = "majorComplaint",
    refund = "refund"
}
export enum ExceptionKind {
    conflict = "conflict",
    missing = "missing"
}
export enum FeedbackReviewState {
    pending = "pending",
    ignored = "ignored",
    adopted = "adopted"
}
export enum FieldRequirement {
    optional = "optional",
    required = "required"
}
export enum InviteStatus {
    revoked = "revoked",
    expired = "expired",
    valid = "valid",
    invalid = "invalid",
    usedUp = "usedUp"
}
export enum IssueSeverity {
    low = "low",
    high = "high",
    medium = "medium"
}
export enum KnowledgeStatus {
    pendingReview = "pendingReview",
    expired = "expired",
    approved = "approved",
    draft = "draft",
    paused = "paused"
}
export enum MappingSource {
    auto = "auto",
    manual = "manual"
}
export enum PipelineStage {
    rulesTemplates = "rulesTemplates",
    cases = "cases",
    done = "done",
    packRefresh = "packRefresh",
    groupMapping = "groupMapping",
    replyOptions = "replyOptions",
    eventSplit = "eventSplit"
}
export enum RedeemResult {
    revoked = "revoked",
    expired = "expired",
    invalid = "invalid",
    usedUp = "usedUp",
    blocked = "blocked",
    joined = "joined",
    alreadyMember = "alreadyMember"
}
export enum ReplyDecision {
    reject = "reject",
    approve = "approve"
}
export enum ReplyOptionStatus {
    pendingReview = "pendingReview",
    expired = "expired",
    approved = "approved",
    rejected = "rejected"
}
export enum ReportStatus {
    notStarted = "notStarted",
    done = "done",
    running = "running"
}
export enum ReviewAction {
    reject = "reject",
    approve = "approve",
    sendBack = "sendBack"
}
export enum ReviewState {
    pendingReview = "pendingReview",
    sentBack = "sentBack",
    approved = "approved",
    rejected = "rejected",
    draft = "draft"
}
export enum ReviewTarget {
    caseItem = "caseItem",
    rule = "rule",
    template = "template"
}
export enum RevisionAction {
    sentBack = "sentBack",
    created = "created",
    expired = "expired",
    approved = "approved",
    updated = "updated",
    rejected = "rejected",
    rolledBack = "rolledBack",
    paused = "paused"
}
export enum RevisionTarget {
    snapshot = "snapshot",
    caseItem = "caseItem",
    rule = "rule",
    template = "template"
}
export enum RiskLevel {
    low = "low",
    high = "high",
    medium = "medium"
}
export enum ShadowLabel {
    correct = "correct",
    wrong = "wrong"
}
export enum ShadowOutcome {
    draft = "draft",
    escalate = "escalate"
}
export enum StepState {
    notStarted = "notStarted",
    done = "done",
    inProgress = "inProgress",
    partial = "partial"
}
export enum UploadStatus {
    open = "open",
    finished = "finished"
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    addEvalCase(input: EvalCaseInput): Promise<Result_17>;
    addException(input: ExceptionInput): Promise<Result_17>;
    appendChunk(sessionId: bigint, chunk: ChunkInput): Promise<Result_21>;
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    batchApproveReplyOptions(ids: Array<bigint>): Promise<Result_20>;
    beginUpload(tab: string, fileName: string, mode: UploadMode): Promise<Result_17>;
    checkInvite(code: string): Promise<InviteStatus>;
    compactLegacyStorage(): Promise<Result_19>;
    createInvite(name: string, maxUses: bigint | null, expiresAt: Time | null): Promise<string>;
    createPluginKey(name: string): Promise<Result_18>;
    createRule(input: RuleInput): Promise<Result_17>;
    createSnapshot(note: string): Promise<Result_17>;
    createTemplate(input: TemplateInput): Promise<Result_17>;
    deleteGroupMapping(id: bigint): Promise<Result_1>;
    execute(qJson: string): Promise<Result__1>;
    exportCases(offset: bigint, limit: bigint): Promise<Page_12>;
    exportDeidEvalCases(offset: bigint, limit: bigint): Promise<Page_11>;
    exportDeidMessages(offset: bigint, limit: bigint): Promise<Page_15>;
    exportDeidShadowRecords(offset: bigint, limit: bigint): Promise<Page_2>;
    exportExceptions(offset: bigint, limit: bigint): Promise<Page_9>;
    exportRawMessages(offset: bigint, limit: bigint): Promise<Page_14>;
    exportRawRows(tab: string | null, offset: bigint, limit: bigint): Promise<Page_13>;
    exportRules(offset: bigint, limit: bigint): Promise<Page_3>;
    exportTemplates(offset: bigint, limit: bigint): Promise<Page>;
    finishUpload(sessionId: bigint): Promise<Result_16>;
    getApiDoc(): Promise<string>;
    getCallerUserRole(): Promise<UserRole>;
    getCase(id: bigint): Promise<Case | null>;
    getCoverageReport(): Promise<CoverageReport>;
    getDataDictionary(): Promise<Array<DataDictionaryEntry>>;
    getLastPackExport(): Promise<PackExportMeta | null>;
    getOverview(): Promise<Overview>;
    getPipelineStatus(): Promise<PipelineStatus>;
    getPluginPack(): Promise<Result_15>;
    getReadReport(): Promise<ReadReport>;
    getReadReportProgress(): Promise<ReportProgress>;
    getReadStandard(): Promise<ReadStandard>;
    getRule(id: bigint): Promise<Rule | null>;
    getSummaryStatus(): Promise<SummaryStatus>;
    getUploadProgress(sessionId: bigint): Promise<UploadProgress | null>;
    http_request(req: Request): Promise<Response>;
    http_request_update(req: Request): Promise<Response>;
    importFeedbackRecords(records: Array<FeedbackInput>): Promise<Result_14>;
    importGroupMappings(rows: Array<GroupMappingRow>): Promise<Result_13>;
    isCallerAdmin(): Promise<boolean>;
    isCallerApproved(): Promise<boolean>;
    isShadowPaused(): Promise<boolean>;
    labelShadowRecord(id: bigint, label: ShadowLabel, note: string | null): Promise<Result_1>;
    listApprovals(): Promise<Array<UserApprovalInfo>>;
    listCases(offset: bigint, limit: bigint): Promise<Page_12>;
    listEvalCases(offset: bigint, limit: bigint): Promise<Page_11>;
    listEvalRuns(offset: bigint, limit: bigint): Promise<Page_10>;
    listExceptions(offset: bigint, limit: bigint): Promise<Page_9>;
    listFeedbackRecords(offset: bigint, limit: bigint, reviewState: FeedbackReviewState | null): Promise<Page_8>;
    listGroupMappingViews(offset: bigint, limit: bigint): Promise<Page_7>;
    listGroupMappings(offset: bigint, limit: bigint): Promise<Page_6>;
    listInvites(): Promise<Array<InviteInfo>>;
    listMustEscalateTopics(): Promise<Array<EscalateTopic>>;
    listOpenUploads(): Promise<Array<UploadProgress>>;
    listPluginKeys(): Promise<Array<PluginAccessKeyView>>;
    listReplyOptions(offset: bigint, limit: bigint, status: ReplyOptionStatus | null, groupRef: string | null): Promise<Page_5>;
    listRevisions(offset: bigint, limit: bigint): Promise<Page_4>;
    listRules(offset: bigint, limit: bigint): Promise<Page_3>;
    listShadowRecords(offset: bigint, limit: bigint): Promise<Page_2>;
    listSnapshots(offset: bigint, limit: bigint): Promise<Page_1>;
    listTemplates(offset: bigint, limit: bigint): Promise<Page>;
    listUnmatchedGroups(): Promise<Array<UnmatchedGroup>>;
    listUploadSessions(): Promise<Array<UploadSession>>;
    listUploadedTabs(): Promise<Array<TabStat>>;
    recordPackExport(version: string, generatedAt: Timestamp, approvedOptionIds: Array<string>): Promise<Result_12>;
    redeemInvite(code: string): Promise<RedeemResult>;
    removeApproval(user: Principal): Promise<void>;
    requestApproval(): Promise<void>;
    resolveException(id: bigint, resolution: string, handled: boolean): Promise<Result_1>;
    restartPipeline(): Promise<Result_11>;
    retryPipeline(): Promise<Result_11>;
    reviewFeedbackRecord(id: string, newState: FeedbackReviewState, note: string | null): Promise<Result_10>;
    reviewItem(target: ReviewTarget, id: bigint, action: ReviewAction, note: string): Promise<Result_1>;
    reviewReplyOption(id: bigint, decision: ReplyDecision, note: string | null): Promise<Result_9>;
    revokeInvite(code: string): Promise<void>;
    revokePluginKey(id: bigint): Promise<Result_1>;
    rollbackToSnapshot(id: bigint): Promise<Result_1>;
    runCrossFileSummary(): Promise<Result_8>;
    runEvaluation(): Promise<Result_7>;
    runPipelineStep(): Promise<Result_6>;
    runReadReportStep(restart: boolean): Promise<Result_5>;
    schema(): Promise<string>;
    searchKnowledge(customerScope: string, topic: string | null, keyword: string): Promise<SearchResult>;
    setApproval(user: Principal, status: ApprovalStatus): Promise<void>;
    setRuleStatus(id: bigint, status: KnowledgeStatus): Promise<Result_1>;
    setShadowPaused(paused: boolean): Promise<Result_1>;
    setTemplateStatus(id: bigint, status: KnowledgeStatus): Promise<Result_1>;
    shadowReply(customerMessage: string, customerScope: string): Promise<Result_4>;
    submitCase(input: CaseInput): Promise<Result_2>;
    suggestCaseDrafts(groupRef: string, startTime: Timestamp | null, limit: bigint): Promise<Result_3>;
    updateCase(id: bigint, input: CaseInput): Promise<Result_2>;
    updateRule(id: bigint, input: RuleInput): Promise<Result_1>;
    updateTemplate(id: bigint, input: TemplateInput): Promise<Result_1>;
    upsertGroupMapping(input: GroupMappingInput): Promise<Result>;
}
