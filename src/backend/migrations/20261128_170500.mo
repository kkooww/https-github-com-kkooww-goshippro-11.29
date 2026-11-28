import Map "mo:core/Map";
import Set "mo:core/Set";
import List "mo:core/List";

// Automatic post-upload pipeline, reply options and plugin sync.
// Subset form: only new stable fields are added; every existing field (ingest with all uploads, rows,
// messages and indexes; knowledge; ops; plugin; access control) carries through untouched.
module {
  type Timestamp = Int;

  type PipelineStage = {
    #eventSplit;
    #cases;
    #rulesTemplates;
    #replyOptions;
    #groupMapping;
    #packRefresh;
    #done;
  };

  type StageCounter = {
    var processed : Nat;
    var remaining : Nat;
    var generated : Nat;
    var finished : Bool;
  };

  type PipelineCounters = {
    eventSplit : StageCounter;
    cases : StageCounter;
    rulesTemplates : StageCounter;
    replyOptions : StageCounter;
    groupMapping : StageCounter;
    packRefresh : StageCounter;
  };

  type PipelineCursors = {
    var messageCursor : Nat;
    var messageEnd : Nat;
    var groupCursor : ?Text;
    var caseCursor : Nat;
    var optionCursor : Nat;
    var mappingCursor : ?Text;
  };

  type PipelineEvent = {
    key : Text;
    groupJid : Text;
    messageIds : [Nat];
    startAt : Timestamp;
    endAt : Timestamp;
  };

  type FailedBatch = {
    stage : PipelineStage;
    cursor : Text;
    at : Timestamp;
    reasonZh : Text;
    attempts : Nat;
  };

  type PipelineTotalsState = {
    var events : Nat;
    var cases : Nat;
    var rules : Nat;
    var templates : Nat;
    var replyOptions : Nat;
    var groupMappings : Nat;
  };

  type PipelineState = {
    var stage : PipelineStage;
    var runId : Nat;
    var startedAt : ?Timestamp;
    var updatedAt : ?Timestamp;
    var finishedAt : ?Timestamp;
    var lastError : ?Text;
    var failedBatch : ?FailedBatch;
    cursors : PipelineCursors;
    counters : PipelineCounters;
    totals : PipelineTotalsState;
    groupMessages : Map.Map<Text, List.List<Nat>>;
    pendingEvents : Map.Map<Text, PipelineEvent>;
    processedEvents : Set.Set<Text>;
    caseByEvent : Map.Map<Text, Nat>;
    ruleByTopic : Map.Map<Text, Nat>;
    templateByRule : Map.Map<Nat, Nat>;
    optionsByCase : Map.Map<Nat, [Nat]>;
    autoRules : Set.Set<Nat>;
    autoTemplates : Set.Set<Nat>;
  };

  type EvidenceRef = { groupRef : Text; messageId : Text };

  type ReplyOptionStatus = { #pendingReview; #approved; #rejected; #expired };

  type ReplyOption = {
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

  type ReplyState = {
    options : Map.Map<Nat, ReplyOption>;
    counters : { var nextOptionId : Nat };
  };

  type MappingSource = { #manual; #auto };

  type PluginAccessKey = {
    id : Nat;
    owner : Principal;
    name : Text;
    keyHash : Blob;
    hint : Text;
    createdAt : Timestamp;
    revokedAt : ?Timestamp;
  };

  type PluginSyncState = {
    keys : Map.Map<Nat, PluginAccessKey>;
    keyByHash : Map.Map<Blob, Nat>;
    mappingSources : Map.Map<Nat, MappingSource>;
    mappingGroupRefs : Map.Map<Nat, Text>;
    counters : { var nextKeyId : Nat };
    var packVersion : Nat;
    var packUpdatedAt : ?Timestamp;
  };

  public type OldActor = {};
  public type NewActor = {
    pipeline : PipelineState;
    replies : ReplyState;
    pluginSync : PluginSyncState;
  };

  func counter() : StageCounter {
    { var processed = 0; var remaining = 0; var generated = 0; var finished = false };
  };

  public func migration(_old : OldActor) : NewActor {
    {
      pipeline = {
        var stage = #eventSplit;
        var runId = 0;
        var startedAt = null;
        var updatedAt = null;
        var finishedAt = null;
        var lastError = null;
        var failedBatch = null;
        cursors = {
          var messageCursor = 0;
          var messageEnd = 0;
          var groupCursor = null;
          var caseCursor = 0;
          var optionCursor = 0;
          var mappingCursor = null;
        };
        counters = {
          eventSplit = counter();
          cases = counter();
          rulesTemplates = counter();
          replyOptions = counter();
          groupMapping = counter();
          packRefresh = counter();
        };
        totals = {
          var events = 0;
          var cases = 0;
          var rules = 0;
          var templates = 0;
          var replyOptions = 0;
          var groupMappings = 0;
        };
        groupMessages = Map.empty();
        pendingEvents = Map.empty();
        processedEvents = Set.empty();
        caseByEvent = Map.empty();
        ruleByTopic = Map.empty();
        templateByRule = Map.empty();
        optionsByCase = Map.empty();
        autoRules = Set.empty();
        autoTemplates = Set.empty();
      };
      replies = {
        options = Map.empty();
        counters = { var nextOptionId = 0 };
      };
      pluginSync = {
        keys = Map.empty();
        keyByHash = Map.empty();
        mappingSources = Map.empty();
        mappingGroupRefs = Map.empty();
        counters = { var nextKeyId = 0 };
        var packVersion = 0;
        var packUpdatedAt = null;
      };
    };
  };
};
