import Map "mo:core/Map";

module {
  type Timestamp = Int;

  type ConformanceLevel = { #conformant; #partial; #nonConformant };

  type IssueSeverity = { #high; #medium; #low };

  type ReportIssue = {
    severity : IssueSeverity;
    tab : Text;
    descriptionZh : Text;
  };

  type ColumnReport = {
    columnIndex : Nat;
    originalHeader : Text;
    mappedField : ?Text;
    mappedLabelZh : Text;
    rowsWithColumn : Nat;
    nonEmpty : Nat;
    fillRateBp : Nat;
    sampleValue : ?Text;
  };

  type TabReport = {
    tab : Text;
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

  type ReportSummary = {
    standardVersion : Text;
    tabsExpected : Nat;
    tabsUploaded : Nat;
    conformantCount : Nat;
    partialCount : Nat;
    nonConformantCount : Nat;
    issues : [ReportIssue];
  };

  type ReportStatus = { #notStarted; #running; #done };

  type ColumnAccum = {
    header : Text;
    order : Nat;
    var rowsWithColumn : Nat;
    var nonEmpty : Nat;
    var sample : ?Text;
  };

  type TabAccum = {
    tab : Text;
    columns : Map.Map<Text, ColumnAccum>;
    var rows : Nat;
    var timeStart : ?Timestamp;
    var timeEnd : ?Timestamp;
  };

  type ReadReportState = {
    var status : ReportStatus;
    var runId : Nat;
    var rawRowCursor : Nat;
    var rawRowEnd : Nat;
    var rowsScanned : Nat;
    var startedAt : ?Timestamp;
    var updatedAt : ?Timestamp;
    var finishedAt : ?Timestamp;
    var basedOnRawRowEnd : Nat;
    var basedOnSessionEnd : Nat;
    var stale : Bool;
    accum : Map.Map<Text, TabAccum>;
    var cachedTabs : [TabReport];
    var cachedSummary : ?ReportSummary;
  };

  // Subset form: every existing field carries through unchanged; only the new report state is added.
  type OldActor = {};
  type NewActor = { readReport : ReadReportState };

  public func migration(_old : OldActor) : NewActor {
    {
      readReport = {
        var status = #notStarted;
        var runId = 0;
        var rawRowCursor = 0;
        var rawRowEnd = 0;
        var rowsScanned = 0;
        var startedAt = null;
        var updatedAt = null;
        var finishedAt = null;
        var basedOnRawRowEnd = 0;
        var basedOnSessionEnd = 0;
        var stale = true;
        accum = Map.empty();
        var cachedTabs = [];
        var cachedSummary = null;
      };
    };
  };
};
