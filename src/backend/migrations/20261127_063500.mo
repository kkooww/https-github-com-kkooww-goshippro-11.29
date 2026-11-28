import Map "mo:core/Map";

module {
  type Timestamp = Int;

  type GroupMapping = {
    id : Nat;
    groupName : Text;
    customerName : Text;
    customerKey : ?Text;
    updatedAt : Timestamp;
  };
  type FeedbackReviewState = { #pending; #adopted; #ignored };
  type FeedbackRecord = {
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
  type PackExportMeta = {
    id : Nat;
    version : Text;
    generatedAt : Timestamp;
    exportedBy : Principal;
    approvedOptionIds : [Text];
  };
  type PluginState = {
    groupMappings : Map.Map<Nat, GroupMapping>;
    groupNameIndex : Map.Map<Text, Nat>;
    feedback : Map.Map<Text, FeedbackRecord>;
    packExports : Map.Map<Nat, PackExportMeta>;
    counters : { var nextGroupMappingId : Nat; var nextPackExportId : Nat };
  };

  // Subset form: every existing stable field (access control, approval, invites, ingest, knowledge, ops) carries through unchanged.
  public type OldActor = {};
  public type NewActor = { plugin : PluginState };

  public func migration(_ : OldActor) : NewActor {
    {
      plugin = {
        groupMappings = Map.empty();
        groupNameIndex = Map.empty();
        feedback = Map.empty();
        packExports = Map.empty();
        counters = { var nextGroupMappingId = 0; var nextPackExportId = 0 };
      };
    };
  };
};
