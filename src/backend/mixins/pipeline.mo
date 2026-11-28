import Nat "mo:core/Nat";
import Result "mo:core/Result";
import Runtime "mo:core/Runtime";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import UserApproval "mo:caffeineai-user-approval/approval";
import Types "../types/common";
import Knowledge "../lib/knowledge";
import Lib "../lib/pipeline";

// Automatic post-upload pipeline. Each call processes one bounded batch of the current stage and
// advances cursors, so it is idempotent and resumable; processedEvents guarantees an event is never
// turned into a case twice, across retries and restarts.
mixin (
  accessControlState : AccessControl.AccessControlState,
  approvalState : UserApproval.UserApprovalState,
  ingest : Types.IngestState,
  knowledge : Types.KnowledgeState,
  ops : Types.OpsState,
  plugin : Types.PluginState,
  replies : Types.ReplyState,
  pluginSync : Types.PluginSyncState,
  pipeline : Types.PipelineState,
) {
  // Marks the batch as started and commits that marker before doing the work. If the work then traps
  // (instruction or memory limit), the marker survives with a Chinese reason, and the next call resumes from
  // the same cursor with a smaller batch; after repeated failures the offending item is skipped.
  func runGuarded(caller : Principal, extraShrink : Nat) : async* Types.PipelineStepResult {
    let start = Time.now();
    if (not Lib.ensureRun(pipeline, ingest, start)) {
      return { done = true; batchProcessed = 0; status = Lib.status(pipeline, pluginSync, start) };
    };
    let cur = Lib.cursorText(pipeline);
    let stageZh = Lib.stageName(pipeline.stage);
    let attempts = switch (pipeline.failedBatch) {
      case (?f) { if (f.stage == pipeline.stage and f.cursor == cur) { f.attempts } else { 0 } };
      case null { 0 };
    };
    pipeline.failedBatch := ?{
      stage = pipeline.stage;
      cursor = cur;
      at = start;
      reasonZh = "「" # stageZh # "」阶段在 " # cur # " 处的批次处理中断(可能超出单次计算或内存上限),下次将从该断点缩小批量继续";
      attempts = attempts + 1;
    };
    if (attempts > 0) {
      pipeline.lastError := ?("上一批次在「" # stageZh # "」阶段 " # cur # " 处中断,正在从断点缩小批量重试(第 " # attempts.toText() # " 次)");
    };
    await async ();
    var skipped : ?Text = null;
    if (attempts >= 5) { skipped := ?Lib.skipCurrent(pipeline, ingest) };
    let shrink = extraShrink * Lib.pow2(Nat.min(attempts, 5));
    let now = Time.now();
    let n = Lib.step(
      { ingest; knowledge; ops; plugin; replies; pluginSync; pipeline; caller; now },
      shrink,
    );
    pipeline.failedBatch := null;
    pipeline.lastError := skipped;
    { done = pipeline.stage == #done; batchProcessed = n; status = Lib.status(pipeline, pluginSync, now) };
  };

  // Approved member or administrator. Runs one bounded batch; on failure records a Chinese reason
  // and the failed batch, and the next call resumes from the same cursor.
  public shared ({ caller }) func runPipelineStep() : async Result.Result<Types.PipelineStepResult, Types.ApiError> {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    #ok(await* runGuarded(caller, 1));
  };

  public shared query ({ caller }) func getPipelineStatus() : async Types.PipelineStatus {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) { Runtime.trap("unauthorized") };
    Lib.status(pipeline, pluginSync, Time.now());
  };

  // Clears the last error / failed batch and continues from the current cursors.
  public shared ({ caller }) func retryPipeline() : async Result.Result<Types.PipelineStatus, Types.ApiError> {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    pipeline.lastError := null;
    pipeline.failedBatch := null;
    let r = await* runGuarded(caller, 4);
    #ok(r.status);
  };

  // Starts a new run over all data from the first stage; dedup state (processedEvents, caseByEvent,
  // ruleByTopic, templateByRule, optionsByCase) is kept so nothing is generated twice.
  public shared ({ caller }) func restartPipeline() : async Result.Result<Types.PipelineStatus, Types.ApiError> {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    let now = Time.now();
    Lib.beginRun(pipeline, ingest, now);
    pipeline.lastError := null;
    pipeline.failedBatch := null;
    #ok(Lib.status(pipeline, pluginSync, now));
  };
};
