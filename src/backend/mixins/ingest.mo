import Result "mo:core/Result";
import Runtime "mo:core/Runtime";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import UserApproval "mo:caffeineai-user-approval/approval";
import Types "../types/common";
import Ingest "../lib/ingest";
import ReadStandard "../lib/read-standard";

mixin (
  accessControlState : AccessControl.AccessControlState,
  approvalState : UserApproval.UserApprovalState,
  ingest : Types.IngestState,
  knowledge : Types.KnowledgeState,
  readReport : Types.ReadReportState,
) {
  func ingestIsAdmin(caller : Principal) : Bool {
    AccessControl.isAdmin(accessControlState, caller);
  };

  func ingestRequireMember(caller : Principal) {
    if (not (ingestIsAdmin(caller) or UserApproval.isApproved(approvalState, caller))) {
      Runtime.trap("无权限:需要已批准的成员");
    };
  };

  func ingestRequireAdmin(caller : Principal) {
    if (not ingestIsAdmin(caller)) { Runtime.trap("无权限:仅管理员可访问原始证据") };
  };

  // Administrator: open an upload session for one CSV tab.
  public shared ({ caller }) func beginUpload(tab : Text, fileName : Text, mode : Types.UploadMode) : async Result.Result<Nat, Types.ApiError> {
    if (not ingestIsAdmin(caller)) { return #err(#unauthorized) };
    Ingest.beginUpload(ingest, caller, tab, fileName, mode, Time.now());
  };

  // Administrator: append a chunk of already parsed rows to an open session.
  public shared ({ caller }) func appendChunk(sessionId : Nat, chunk : Types.ChunkInput) : async Result.Result<Types.ChunkResult, Types.ApiError> {
    if (not ingestIsAdmin(caller)) { return #err(#unauthorized) };
    Ingest.appendChunk(ingest, sessionId, chunk, Time.now());
  };

  // Administrator: close the session; partial results stay readable. Constant cost: marks the session finished
  // (its row counts are already on the session); calling again on a finished session returns the same ok result.
  public shared ({ caller }) func finishUpload(sessionId : Nat) : async Result.Result<Types.UploadSession, Types.ApiError> {
    if (not ingestIsAdmin(caller)) { return #err(#unauthorized) };
    let result = Ingest.finishUpload(ingest, sessionId, Time.now());
    switch (result) {
      case (#ok(_)) { ReadStandard.markStale(readReport) };
      case (#err(_)) {};
    };
    result;
  };

  // Administrator: run once after all files finished (repeat while backfillDone is false). Directory and group
  // aggregates, unmatched-group exceptions (idempotent). Result carries simple counts.
  public shared ({ caller }) func runCrossFileSummary() : async Result.Result<Types.SummaryResult, Types.ApiError> {
    if (not ingestIsAdmin(caller)) { return #err(#unauthorized) };
    #ok(Ingest.runCrossFileSummary(ingest, knowledge, Time.now()));
  };

  // Administrator: reclaim legacy storage in bounded steps (repeat until done is true).
  public shared ({ caller }) func compactLegacyStorage() : async Result.Result<{ done : Bool; removed : Nat }, Types.ApiError> {
    if (not ingestIsAdmin(caller)) { return #err(#unauthorized) };
    let step = Ingest.compactStep(ingest, 2000);
    #ok({ done = step.done; removed = step.removed });
  };

  // Approved users: resume information of one upload session (confirmed chunks, status, tab, file name).
  public shared query ({ caller }) func getUploadProgress(sessionId : Nat) : async ?Types.UploadProgress {
    ingestRequireMember(caller);
    Ingest.uploadProgress(ingest, sessionId);
  };

  // Approved users: sessions still open (newest first, at most 50) with their confirmed chunks, for resuming after reload.
  public shared query ({ caller }) func listOpenUploads() : async [Types.UploadProgress] {
    ingestRequireMember(caller);
    Ingest.openUploads(ingest);
  };

  // Approved users: whether accumulated statistics cover all previously stored data.
  public shared query ({ caller }) func getSummaryStatus() : async Types.SummaryStatus {
    ingestRequireMember(caller);
    Ingest.summaryStatus(ingest);
  };

  // Approved users: tabs uploaded so far (de-identified metadata only).
  public shared query ({ caller }) func listUploadedTabs() : async [Types.TabStat] {
    ingestRequireMember(caller);
    Ingest.listTabs(ingest);
  };

  public shared query ({ caller }) func listUploadSessions() : async [Types.UploadSession] {
    ingestRequireMember(caller);
    Ingest.listSessions(ingest);
  };

  public shared query ({ caller }) func getDataDictionary() : async [Types.DataDictionaryEntry] {
    ingestRequireMember(caller);
    Ingest.dictionary(ingest);
  };

  public shared query ({ caller }) func getCoverageReport() : async Types.CoverageReport {
    ingestRequireMember(caller);
    Ingest.coverage(ingest);
  };

  // De-identified message table export (paged): phones, JIDs and amounts masked.
  public shared query ({ caller }) func exportDeidMessages(offset : Nat, limit : Nat) : async Types.Page<Types.DeidMessage> {
    ingestRequireMember(caller);
    Ingest.deidPage(ingest, offset, limit);
  };

  // Administrator only: raw evidence exports.
  public shared query ({ caller }) func exportRawMessages(offset : Nat, limit : Nat) : async Types.Page<Types.ChatMessage> {
    ingestRequireAdmin(caller);
    Ingest.rawMessagesPage(ingest, offset, limit);
  };

  public shared query ({ caller }) func exportRawRows(tab : ?Text, offset : Nat, limit : Nat) : async Types.Page<Types.RawRow> {
    ingestRequireAdmin(caller);
    Ingest.rawRowsPage(ingest, tab, offset, limit);
  };

  // Approved users (administrators and reviewers). Deterministic, no AI call: reviewer-editable,
  // de-identified case drafts for one group (pseudonymous group reference), optionally from a start time.
  // Roles: phone vs staff tab, then group members tab, then corroborated display name only; anything else is
  // "待核实". An unmatched group is added once to the exception list as a missing item.
  public shared ({ caller }) func suggestCaseDrafts(groupRef : Text, startTime : ?Types.Timestamp, limit : Nat) : async Result.Result<Types.DraftSuggestions, Types.ApiError> {
    if (caller.isAnonymous() or not (ingestIsAdmin(caller) or UserApproval.isApproved(approvalState, caller))) {
      return #err(#unauthorized);
    };
    Ingest.suggestDrafts(ingest, knowledge, groupRef, startTime, limit, Time.now());
  };

  // Approved users: groups in native messages that cannot be matched to a customer ledger entry
  // or whose sender roles are unverified, with the reason.
  public shared query ({ caller }) func listUnmatchedGroups() : async [Types.UnmatchedGroup] {
    ingestRequireMember(caller);
    Ingest.unmatchedGroups(ingest, Ingest.buildDirectory(ingest));
  };

  // Approved users: the versioned reading standard (表格读取格式标准 v1).
  public shared query ({ caller }) func getReadStandard() : async Types.ReadStandard {
    ingestRequireMember(caller);
    ReadStandard.standard();
  };

  // Approved users: cached standard-based import report with its progress (no scanning).
  public shared query ({ caller }) func getReadReport() : async Types.ReadReport {
    ingestRequireMember(caller);
    ReadStandard.report(readReport, ingest);
  };

  // Approved users: lightweight progress / staleness of the cached report.
  public shared query ({ caller }) func getReadReportProgress() : async Types.ReportProgress {
    ingestRequireMember(caller);
    ReadStandard.progress(readReport, ingest);
  };

  // Administrator: advance the report computation in a bounded batch (repeat until done is true).
  // restart = true discards the running run and starts over; a stale report restarts automatically.
  public shared ({ caller }) func runReadReportStep(restart : Bool) : async Result.Result<Types.ReadReportStepResult, Types.ApiError> {
    if (not ingestIsAdmin(caller)) { return #err(#unauthorized) };
    #ok(ReadStandard.step(readReport, ingest, restart, 3000, Time.now()));
  };
};
