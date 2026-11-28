import Result "mo:core/Result";
import Runtime "mo:core/Runtime";
import Text "mo:core/Text";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import UserApproval "mo:caffeineai-user-approval/approval";
import Types "../types/common";
import ShadowEval "../lib/shadow-eval";

mixin (
  accessControlState : AccessControl.AccessControlState,
  approvalState : UserApproval.UserApprovalState,
  ingest : Types.IngestState,
  knowledge : Types.KnowledgeState,
  ops : Types.OpsState,
) {
  func shadowRequireMember(caller : Principal) {
    if (not ShadowEval.isMember(accessControlState, approvalState, caller)) {
      Runtime.trap("Unauthorized: only approved members can use this");
    };
  };

  // ---- shadow replies (backend inference path; no outbound delivery)
  public shared ({ caller }) func shadowReply(customerMessage : Text, customerScope : Text) : async Result.Result<Types.ShadowResult, Types.ApiError> {
    if (not ShadowEval.isMember(accessControlState, approvalState, caller)) {
      return #err(#unauthorized);
    };
    if (ops.settings.shadowPaused) {
      return #err(#conflict("影子回复已暂停"));
    };
    if (customerMessage.trim(#char ' ').isEmpty()) {
      return #err(#invalid("客户消息不能为空"));
    };
    if (customerMessage.size() > 8000) {
      return #err(#invalid("客户消息过长(上限 8000 字符)"));
    };
    let now = Time.now();
    let generated = await* ShadowEval.generate<system>(knowledge, customerMessage, customerScope, [], now);
    #ok(ShadowEval.record(ops, caller, now, customerMessage, customerScope, ShadowEval.constrain(generated)));
  };

  public shared ({ caller }) func labelShadowRecord(id : Nat, label_ : Types.ShadowLabel, note : ?Text) : async Result.Result<(), Types.ApiError> {
    if (not ShadowEval.isMember(accessControlState, approvalState, caller)) {
      return #err(#unauthorized);
    };
    if (ShadowEval.labelRecord(ops, caller, id, label_, note)) { #ok(()) } else { #err(#notFound) };
  };

  public shared query ({ caller }) func listShadowRecords(offset : Nat, limit : Nat) : async Types.Page<Types.ShadowRecord> {
    shadowRequireMember(caller);
    ShadowEval.listShadow(ops, offset, limit);
  };

  // De-identified exports for the default package (masked customer messages, drafts and rationale).
  public shared query ({ caller }) func exportDeidShadowRecords(offset : Nat, limit : Nat) : async Types.Page<Types.ShadowRecord> {
    shadowRequireMember(caller);
    ShadowEval.exportShadowPage(ops, offset, limit);
  };

  public shared query ({ caller }) func exportDeidEvalCases(offset : Nat, limit : Nat) : async Types.Page<Types.EvalCase> {
    shadowRequireMember(caller);
    ShadowEval.exportEvalPage(ops, offset, limit);
  };

  // Administrator: pause switch stops shadow replies.
  public shared ({ caller }) func setShadowPaused(paused : Bool) : async Result.Result<(), Types.ApiError> {
    if (not ShadowEval.isAdmin(accessControlState, caller)) {
      return #err(#unauthorized);
    };
    ops.settings.shadowPaused := paused;
    #ok(());
  };

  public query func isShadowPaused() : async Bool {
    ops.settings.shadowPaused;
  };

  // ---- evaluation
  public shared ({ caller }) func addEvalCase(input : Types.EvalCaseInput) : async Result.Result<Nat, Types.ApiError> {
    if (not ShadowEval.isMember(accessControlState, approvalState, caller)) {
      return #err(#unauthorized);
    };
    if (input.customerMessage.trim(#char ' ').isEmpty()) {
      return #err(#invalid("评测用例的客户消息不能为空"));
    };
    #ok(ShadowEval.addCase(ops, caller, Time.now(), input));
  };

  public shared query ({ caller }) func listEvalCases(offset : Nat, limit : Nat) : async Types.Page<Types.EvalCase> {
    shadowRequireMember(caller);
    ShadowEval.listCases(ops, offset, limit);
  };

  // Scores all evaluation cases and records a run with a hard-gate verdict.
  public shared ({ caller }) func runEvaluation() : async Result.Result<Types.EvalRun, Types.ApiError> {
    if (not ShadowEval.isMember(accessControlState, approvalState, caller)) {
      return #err(#unauthorized);
    };
    if (ops.evalCases.size() == 0) {
      return #err(#invalid("尚无评测用例"));
    };
    #ok(await* ShadowEval.runAll<system>(knowledge, ops, caller));
  };

  public shared query ({ caller }) func listEvalRuns(offset : Nat, limit : Nat) : async Types.Page<Types.EvalRun> {
    shadowRequireMember(caller);
    ShadowEval.listRuns(ops, offset, limit);
  };

  // ---- revisions and snapshots
  public shared query ({ caller }) func listRevisions(offset : Nat, limit : Nat) : async Types.Page<Types.Revision> {
    shadowRequireMember(caller);
    ShadowEval.listRevisionPage(ops, offset, limit);
  };

  // Administrator: capture approved knowledge / roll back to a snapshot.
  public shared ({ caller }) func createSnapshot(note : Text) : async Result.Result<Nat, Types.ApiError> {
    if (not ShadowEval.isAdmin(accessControlState, caller)) {
      return #err(#unauthorized);
    };
    #ok(ShadowEval.createSnapshot(knowledge, ops, caller, Time.now(), note));
  };

  public shared ({ caller }) func rollbackToSnapshot(id : Nat) : async Result.Result<(), Types.ApiError> {
    if (not ShadowEval.isAdmin(accessControlState, caller)) {
      return #err(#unauthorized);
    };
    if (ShadowEval.rollback(knowledge, ops, caller, Time.now(), id)) { #ok(()) } else { #err(#notFound) };
  };

  public shared query ({ caller }) func listSnapshots(offset : Nat, limit : Nat) : async Types.Page<Types.Snapshot> {
    shadowRequireMember(caller);
    ShadowEval.listSnapshotPage(ops, offset, limit);
  };

  // ---- overview (partial results always readable; counts only)
  public query func getOverview() : async Types.Overview {
    ShadowEval.overview(ingest, knowledge, ops);
  };
};
