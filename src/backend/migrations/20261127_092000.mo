import Map "mo:core/Map";

// Ingest: compact dedup keys, resumable uploads and accumulated aggregates.
// Existing maps (sessions, tabs, rawRows, rawRowIndex, messages, messageIndex, counters) are reused as the same
// values: nothing is copied, re-keyed or scanned. Aggregates for already stored data are backfilled lazily and in
// bounded steps by the application (cursors start at 0, legacy end ids come from the existing counters).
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
  type Counters = { var nextSessionId : Nat; var nextRawRowId : Nat; var nextMessageId : Nat };

  type OldIngestState = {
    sessions : Map.Map<Nat, UploadSession>;
    tabs : Map.Map<Text, TabStat>;
    rawRows : Map.Map<Nat, RawRow>;
    rawRowIndex : Map.Map<Text, Nat>;
    messages : Map.Map<Nat, ChatMessage>;
    messageIndex : Map.Map<Text, Nat>;
    counters : Counters;
  };

  type ChunkResult = {
    received : Nat;
    added : Nat;
    duplicates : Nat;
    messagesAdded : Nat;
    messagesEdited : Nat;
    messagesRevoked : Nat;
    missingKeyEvidence : Nat;
    alreadyApplied : Bool;
  };
  type ChunkRecord = {
    sessionId : Nat;
    firstRowIndex : Nat;
    rowCount : Nat;
    confirmedAt : Timestamp;
    result : ChunkResult;
  };
  type GroupAgg = {
    jid : Text;
    var distinctCount : Nat;
    var firstAt : ?Timestamp;
    var lastAt : ?Timestamp;
    var currentCount : Nat;
    var currentFirst : ?Timestamp;
    var currentLast : ?Timestamp;
    senders : Map.Map<Text, Nat>;
    var listed : Bool;
  };
  type AggState = {
    var distinctMessages : Nat;
    var editVersions : Nat;
    var revokedVersions : Nat;
    var missingEvidence : Nat;
    var messageCursor : Nat;
    var rawRowCursor : Nat;
    legacyMessageEnd : Nat;
    legacyRawRowEnd : Nat;
    var lastSummaryAt : ?Timestamp;
  };

  type NewIngestState = {
    sessions : Map.Map<Nat, UploadSession>;
    tabs : Map.Map<Text, TabStat>;
    rawRows : Map.Map<Nat, RawRow>;
    rawRowIndex : Map.Map<Text, Nat>;
    messages : Map.Map<Nat, ChatMessage>;
    messageIndex : Map.Map<Text, Nat>;
    counters : Counters;
    rawRowHashIndex : Map.Map<Nat64, Nat>;
    messageHashIndex : Map.Map<Nat64, Nat>;
    chunkLog : Map.Map<Nat, ChunkRecord>;
    groups : Map.Map<Text, GroupAgg>;
    agg : AggState;
  };

  // Subset form: every other stable field (access control, approval, invites, knowledge, ops, plugin) carries through unchanged.
  public type OldActor = { ingest : OldIngestState };
  public type NewActor = { ingest : NewIngestState };

  public func migration(old : OldActor) : NewActor {
    let i = old.ingest;
    {
      ingest = {
        sessions = i.sessions;
        tabs = i.tabs;
        rawRows = i.rawRows;
        rawRowIndex = i.rawRowIndex;
        messages = i.messages;
        messageIndex = i.messageIndex;
        counters = i.counters;
        rawRowHashIndex = Map.empty();
        messageHashIndex = Map.empty();
        chunkLog = Map.empty();
        groups = Map.empty();
        agg = {
          var distinctMessages = 0;
          var editVersions = 0;
          var revokedVersions = 0;
          var missingEvidence = 0;
          var messageCursor = 0;
          var rawRowCursor = 0;
          legacyMessageEnd = i.counters.nextMessageId;
          legacyRawRowEnd = i.counters.nextRawRowId;
          var lastSummaryAt = null;
        };
      };
    };
  };
};
