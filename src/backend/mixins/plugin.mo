import List "mo:core/List";
import Random "mo:core/Random";
import Result "mo:core/Result";
import Runtime "mo:core/Runtime";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import UserApproval "mo:caffeineai-user-approval/approval";
import Types "../types/common";
import Lib "../lib/plugin";
import Knowledge "../lib/knowledge";

mixin (
  accessControlState : AccessControl.AccessControlState,
  approvalState : UserApproval.UserApprovalState,
  knowledge : Types.KnowledgeState,
  plugin : Types.PluginState,
  replies : Types.ReplyState,
  pluginSync : Types.PluginSyncState,
) {
  // ---- group mappings with their source (auto = created by the pipeline, manual = entered by a member)
  public shared query ({ caller }) func listGroupMappingViews(offset : Nat, limit : Nat) : async Types.Page<Types.GroupMappingView> {
    requirePluginMember(caller);
    Lib.listMappingViews(plugin, pluginSync, offset, limit);
  };

  // ---- personal plugin access keys (signed-in member; only a hash of the secret is stored)
  public shared ({ caller }) func createPluginKey(name : Text) : async Result.Result<Types.PluginAccessKeyCreated, Types.ApiError> {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    if (not Lib.canCreateKey(pluginSync, caller)) {
      return #err(#invalid("每人最多 20 个有效密钥,请先撤销不用的密钥"));
    };
    let rng = Random.crypto();
    let bytes = List.empty<Nat8>();
    while (bytes.size() < Lib.secretBytes) {
      bytes.add(await* rng.nat8());
    };
    Lib.createKey(pluginSync, caller, name, Lib.secretFromBytes(bytes.toArray()), Time.now());
  };

  public shared query ({ caller }) func listPluginKeys() : async [Types.PluginAccessKeyView] {
    requirePluginMember(caller);
    Lib.listKeys(pluginSync, caller);
  };

  public shared ({ caller }) func revokePluginKey(id : Nat) : async Result.Result<(), Types.ApiError> {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    Lib.revokeKey(pluginSync, caller, id, Time.now());
  };

  // ---- latest de-identified knowledge pack for the signed-in app (same content as the HTTP sync endpoint)
  public shared query ({ caller }) func getPluginPack() : async Result.Result<Types.PluginPack, Types.ApiError> {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    ignore knowledge;
    #ok(Lib.buildPack(plugin, replies, pluginSync, Time.now()));
  };

  func requirePluginMember(caller : Principal) {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) {
      Runtime.trap("unauthorized");
    };
  };

  // ---- group name -> customer mappings (administrators and approved members)
  public shared query ({ caller }) func listGroupMappings(offset : Nat, limit : Nat) : async Types.Page<Types.GroupMapping> {
    requirePluginMember(caller);
    Knowledge.paginate(Knowledge.valuesOf(plugin.groupMappings), offset, limit);
  };

  public shared ({ caller }) func upsertGroupMapping(input : Types.GroupMappingInput) : async Result.Result<Types.GroupMapping, Types.ApiError> {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    Lib.upsertMapping(plugin, pluginSync, input, Time.now());
  };

  public shared ({ caller }) func deleteGroupMapping(id : Nat) : async Result.Result<(), Types.ApiError> {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    if (Lib.deleteMapping(plugin, pluginSync, id, Time.now())) { #ok(()) } else { #err(#notFound) };
  };

  public shared ({ caller }) func importGroupMappings(rows : [Types.GroupMappingRow]) : async Result.Result<Types.GroupMappingImportResult, Types.ApiError> {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    if (rows.size() > Lib.maxImportRows) {
      return #err(#invalid("一次最多导入 2000 行,请分批粘贴"));
    };
    #ok(Lib.importMappings(plugin, pluginSync, rows, Time.now()));
  };

  // ---- plugin feedback log
  public shared ({ caller }) func importFeedbackRecords(records : [Types.FeedbackInput]) : async Result.Result<Types.FeedbackImportResult, Types.ApiError> {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    if (records.size() > Lib.maxFeedbackBatch) {
      return #err(#invalid("一次最多导入 500 条记录,请分批导入"));
    };
    #ok(Lib.importFeedback(plugin, records, Time.now()));
  };

  public shared query ({ caller }) func listFeedbackRecords(offset : Nat, limit : Nat, reviewState : ?Types.FeedbackReviewState) : async Types.Page<Types.FeedbackRecord> {
    requirePluginMember(caller);
    Lib.listFeedback(plugin, offset, limit, reviewState);
  };

  public shared ({ caller }) func reviewFeedbackRecord(id : Text, newState : Types.FeedbackReviewState, note : ?Text) : async Result.Result<Types.FeedbackRecord, Types.ApiError> {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    Lib.reviewFeedback(plugin, id, newState, note);
  };

  // ---- knowledge pack export log
  public shared ({ caller }) func recordPackExport(version : Text, generatedAt : Types.Timestamp, approvedOptionIds : [Text]) : async Result.Result<Types.PackExportMeta, Types.ApiError> {
    if (not Knowledge.isMember(accessControlState, approvalState, caller)) { return #err(#unauthorized) };
    Lib.recordPackExport(plugin, caller, version, generatedAt, approvedOptionIds);
  };

  public shared query ({ caller }) func getLastPackExport() : async ?Types.PackExportMeta {
    requirePluginMember(caller);
    Lib.lastPackExport(plugin);
  };
};
