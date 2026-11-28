import Nat "mo:core/Nat";
import Nat32 "mo:core/Nat32";
import Nat64 "mo:core/Nat64";
import List "mo:core/List";
import Char "mo:core/Char";
import Text "mo:core/Text";

// Text helpers for the ingest domain: hashing, header recognition, time parsing and de-identification.
module {
  // ------------------------------------------------------------------ hashing

  func fnvText(t : Text, seed : Nat64) : Nat64 {
    var h = seed;
    for (c in t.chars()) {
      h := (h ^ c.toNat32().toNat64()) *% 1099511628211;
    };
    h;
  };

  func shortHash(t : Text) : Text {
    (fnvText(t, 14695981039346656037) % 100000000).toNat().toText();
  };

  // Content fingerprint of a raw row (two independent 64-bit hashes), used for idempotent re-uploads.
  public func rowFingerprint(tab : Text, cells : [Text]) : Text {
    var a : Nat64 = 14695981039346656037;
    var b : Nat64 = 7809847782465536322;
    for (cell in cells.values()) {
      for (c in cell.chars()) {
        let v = c.toNat32().toNat64();
        a := (a ^ v) *% 1099511628211;
        b := (b +% v +% 1) *% 6364136223846793005;
      };
      a := (a ^ 31) *% 1099511628211;
      b := (b +% 31) *% 6364136223846793005;
    };
    tab # ":" # cells.size().toText() # ":" # a.toText() # ":" # b.toText();
  };

  func mix64(x0 : Nat64) : Nat64 {
    var x = x0;
    x := x ^ (x >> 33);
    x := x *% 0xff51afd7ed558ccd;
    x := x ^ (x >> 33);
    x := x *% 0xc4ceb9fe1a85ec53;
    x ^ (x >> 33);
  };

  func feed(h0 : Nat64, t : Text) : Nat64 {
    var h = h0;
    for (c in t.chars()) {
      h := (h ^ c.toNat32().toNat64()) *% 1099511628211;
    };
    h;
  };

  // Compact 64-bit dedup key of a raw row (tab + all cells). Collisions are resolved by the caller (verified probing).
  public func hashRowKey(tab : Text, cells : [Text]) : Nat64 {
    var h : Nat64 = 14695981039346656037;
    h := feed(h, tab);
    h := (h ^ 1114112) *% 1099511628211;
    h := (h ^ cells.size().toNat64()) *% 1099511628211;
    for (cell in cells.values()) {
      h := feed(h, cell);
      h := (h ^ 1114113) *% 1099511628211;
    };
    mix64(h);
  };

  // Compact 64-bit dedup key of a message (group JID + native message id).
  public func hashMsgKey(groupJid : Text, nativeMessageId : Text) : Nat64 {
    var h : Nat64 = 14695981039346656037;
    h := feed(h, groupJid);
    h := (h ^ 1114112) *% 1099511628211;
    h := feed(h, nativeMessageId);
    mix64(h);
  };

  // Pseudonymous group reference used in every de-identified view.
  public func groupRef(jid : Text) : Text { "群-" # shortHash(jid) };

  public func senderRef(sender : Text) : Text {
    if (sender == "") { "未知发言人" } else { "发言人-" # shortHash(sender) };
  };

  // -------------------------------------------------------- header recognition

  public func norm(t : Text) : Text {
    t.toLower().replace(#char ' ', "").replace(#char '_', "").replace(#char '-', "").replace(#char '\n', "");
  };

  public func has(h : Text, words : [Text]) : Bool {
    words.any(func w = h.contains(#text w));
  };

  public func trimWs(t : Text) : Text {
    t.trim(#predicate(func c = c.isWhitespace()));
  };

  public func findCol(headers : [Text], wanted : [Text], unwanted : [Text]) : ?Nat {
    var i = 0;
    for (h in headers.values()) {
      if (has(h, wanted) and not has(h, unwanted)) { return ?i };
      i += 1;
    };
    null;
  };

  public let jidWords : [Text] = ["groupjid", "群jid", "群组jid", "群聊jid", "chatjid", "remotejid", "群id", "groupid", "群聊id", "jid"];
  public let jidNot : [Text] = ["sender", "发言", "发送", "participant", "引用", "quote", "from"];
  public let msgWords : [Text] = ["messageid", "msgid", "消息id", "消息编号", "消息标识", "nativeid", "stanza", "keyid"];
  public let msgNot : [Text] = ["引用", "quote", "reply", "回复", "parent"];
  public let timeWords : [Text] = ["时间", "time", "date", "日期", "timestamp"];
  public let timeNot : [Text] = ["更新", "update", "导入", "import", "抓取", "编辑", "edit", "撤回", "revoke"];
  public let senderWords : [Text] = ["发送人", "发送者", "发言人", "发信人", "sender", "participant", "author", "from", "成员"];
  public let senderNot : [Text] = ["角色", "role"];
  public let kindWords : [Text] = ["消息类型", "类型", "msgtype", "messagetype", "type", "kind"];
  public let bodyWords : [Text] = ["消息内容", "正文", "内容", "body", "text", "content", "message"];
  public let bodyNot : [Text] = ["id", "类型", "type", "时间", "time", "编号"];
  public let revokeWords : [Text] = ["撤回", "revoke", "recall", "deleted", "已删除"];

  public func isChatHeaders(headers : [Text]) : Bool {
    findCol(headers, jidWords, jidNot) != null and findCol(headers, msgWords, msgNot) != null;
  };

  public func fieldMeaning(header : Text) : Text {
    let n = norm(header);
    if (has(n, jidWords) and not has(n, jidNot)) { "群 JID(原始标识,仅管理员可见)" } else if (has(n, msgWords) and not has(n, msgNot)) {
      "原生消息 ID(与群 JID 组成去重键)";
    } else if (has(n, revokeWords)) { "撤回/删除标记" } else if (has(n, timeWords) and not has(n, timeNot)) {
      "时间(无时区后缀按北京时间 UTC+8;个别页签混用 +08:00 与 UTC)";
    } else if (has(n, senderWords) and not has(n, senderNot)) { "发言人(电话/JID,检索层已脱敏)" } else if (has(n, kindWords)) {
      "消息类型(图片/语音/视频/文档等)";
    } else if (has(n, bodyWords) and not has(n, bodyNot)) { "消息正文(可能含电话、金额、引用,检索层已脱敏)" } else {
      "含义待人工确认";
    };
  };

  public func isMedia(kind : Text) : Bool {
    has(kind.toLower(), ["image", "audio", "video", "document", "ptt", "photo", "图", "音", "视频", "文档", "文件", "pdf", "file"]);
  };

  public func isRevokedRow(kind : Text, body : Text, flag : Text) : Bool {
    let f = norm(flag);
    let flagged = f == "1" or f == "y" or has(f, ["true", "yes", "是", "已撤回", "已删除", "revoked", "deleted"]);
    flagged or has(kind.toLower(), ["revoke", "撤回"]) or has(body.toLower(), ["此消息已被撤回", "撤回了一条消息", "this message was deleted", "message was revoked"]);
  };

  // -------------------------------------------------------------- time parsing

  func daysFromCivil(y : Int, m : Int, d : Int) : Int {
    let y2 = if (m <= 2) { y - 1 } else { y };
    let era = y2 / 400;
    let yoe = y2 - era * 400;
    let mp = (m + 9) % 12;
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468;
  };

  // Parses "YYYY-MM-DD[ T]hh:mm[:ss[.fff]][Z|UTC|+hh:mm]" or an epoch value. Without an offset: Beijing time.
  // Returns Unix nanoseconds.
  public func parseTime(raw : Text) : ?Int {
    let cs = trimWs(raw).toArray();
    let n = cs.size();
    if (n == 0) { return null };
    var digitsOnly = true;
    for (c in cs.values()) {
      if (not c.isDigit()) { digitsOnly := false };
    };
    if (digitsOnly) {
      var v : Nat = 0;
      for (c in cs.values()) { v := v * 10 + (c.toNat32().toNat() - 48) };
      if (n >= 13) { return ?(v.toInt() * 1_000_000) };
      if (n >= 9) { return ?(v.toInt() * 1_000_000_000) };
      return null;
    };
    var pos = 0;
    func readNum(maxLen : Nat) : ?Nat {
      var v : Nat = 0;
      var cnt = 0;
      while (pos < n and cnt < maxLen and cs[pos].isDigit()) {
        v := v * 10 + (cs[pos].toNat32().toNat() - 48);
        pos += 1;
        cnt += 1;
      };
      if (cnt == 0) { null } else { ?v };
    };
    let ?yr = readNum(4) else return null;
    if (pos >= n) { return null };
    pos += 1;
    let ?mo = readNum(2) else return null;
    if (pos >= n) { return null };
    pos += 1;
    let ?dy = readNum(2) else return null;
    var hh : Nat = 0;
    var mi : Nat = 0;
    var ss : Nat = 0;
    var offsetMin : Int = 480;
    if (pos < n and (cs[pos] == ' ' or cs[pos] == 'T')) {
      pos += 1;
      hh := readNum(2) ?? 0;
      if (pos < n and cs[pos] == ':') {
        pos += 1;
        mi := readNum(2) ?? 0;
        if (pos < n and cs[pos] == ':') {
          pos += 1;
          ss := readNum(2) ?? 0;
        };
      };
      if (pos < n and cs[pos] == '.') {
        pos += 1;
        ignore readNum(9);
      };
      while (pos < n and cs[pos] == ' ') { pos += 1 };
      if (pos < n) {
        let c = cs[pos];
        if (c == 'Z' or c == 'z' or c == 'U' or c == 'u') { offsetMin := 0 } else if (c == '+' or c == '-') {
          pos += 1;
          let oh = readNum(2) ?? 0;
          if (pos < n and cs[pos] == ':') { pos += 1 };
          let om = readNum(2) ?? 0;
          let mag = (oh * 60 + om).toInt();
          offsetMin := if (c == '+') { mag } else { -mag };
        };
      };
    };
    if (yr < 1970 or mo < 1 or mo > 12 or dy < 1 or dy > 31 or hh > 23 or mi > 59 or ss > 60) { return null };
    let days = daysFromCivil(yr.toInt(), mo.toInt(), dy.toInt());
    let secs = days * 86400 + (hh * 3600 + mi * 60 + ss).toInt() - offsetMin * 60;
    ?(secs * 1_000_000_000);
  };

  // ------------------------------------------------------------ de-identification

  func lc(c : Char) : Nat32 {
    let v = c.toNat32();
    if (v >= 65 and v <= 90) { v + 32 } else { v };
  };

  func startsWithAt(cs : [Char], i : Nat, word : Text) : Bool {
    let w = word.toArray();
    if (i + w.size() > cs.size()) { return false };
    var k = 0;
    while (k < w.size()) {
      if (lc(cs[i + k]) != w[k].toNat32()) { return false };
      k += 1;
    };
    true;
  };

  func numEnd(cs : [Char], start : Nat) : Nat {
    let n = cs.size();
    var j = start;
    while (j < n) {
      if (cs[j].isDigit()) { j += 1 } else if ((cs[j] == ',' or cs[j] == '.') and j > start and j + 1 < n and cs[j + 1].isDigit()) { j += 1 } else { return j };
    };
    j;
  };

  func skipSpaces(cs : [Char], from0 : Nat) : Nat {
    var k = from0;
    while (k < cs.size() and cs[k] == ' ') { k += 1 };
    k;
  };

  let amountPrefixes : [Text] = ["rmb", "usd", "cny", "eur", "¥", "￥", "$", "€", "£", "人民币", "美元"];
  let amountUnits : [Text] = ["人民币", "美元", "美金", "rmb", "usd", "cny", "eur", "元", "块", "万", "刀", "欧"];

  // Length of the first word of `words` found at position i (0 when none).
  func wordAt(cs : [Char], i : Nat, words : [Text]) : Nat {
    for (w in words.values()) {
      if (startsWithAt(cs, i, w)) { return w.toArray().size() };
    };
    0;
  };

  func dateLike(cs : [Char], i : Nat, j : Nat) : Bool {
    var lens : [Nat] = [];
    var cur = 0;
    var k = i;
    while (k < j) {
      if (cs[k] == '-') {
        lens := lens.concat([cur]);
        cur := 0;
      } else { cur += 1 };
      k += 1;
    };
    lens := lens.concat([cur]);
    lens.size() == 3 and lens[0] == 4 and lens[1] <= 2 and lens[2] <= 2;
  };

  // Masks phone numbers, JIDs and amounts in free text.
  public func maskText(t : Text) : Text {
    let cs = t.toArray();
    let n = cs.size();
    let out = List.empty<Char>();
    func emit(s : Text) { for (ch in s.chars()) { out.add(ch) } };
    var i = 0;
    while (i < n) {
      let c = cs[i];
      let pre = wordAt(cs, i, amountPrefixes);
      var handled = false;
      if (pre > 0) {
        let k = skipSpaces(cs, i + pre);
        let e = numEnd(cs, k);
        if (e > k) {
          emit("[金额]");
          i := e;
          handled := true;
        };
      };
      if (not handled and (c.isDigit() or (c == '+' and i + 1 < n and cs[i + 1].isDigit()))) {
        let spaced = c == '+';
        var j = if (spaced) { i + 1 } else { i };
        var digits = 0;
        var scanning = true;
        while (scanning and j < n) {
          if (cs[j].isDigit()) {
            digits += 1;
            j += 1;
          } else if (cs[j] == '-' and j > i and j + 1 < n and cs[j + 1].isDigit()) { j += 1 } else if (spaced and cs[j] == ' ' and j + 1 < n and cs[j + 1].isDigit()) { j += 1 } else { scanning := false };
        };
        if (j < n and cs[j] == '@') {
          var k = j + 1;
          while (k < n and (cs[k].isDigit() or cs[k].isAlphabetic() or cs[k] == '.')) { k += 1 };
          emit("[JID]");
          i := k;
        } else {
          let ne = if (spaced) { i } else { numEnd(cs, i) };
          let uk = skipSpaces(cs, ne);
          let unit = if (ne > i) { wordAt(cs, uk, amountUnits) } else { 0 };
          if (unit > 0) {
            emit("[金额]");
            i := uk + unit;
          } else if (digits >= 7 and not dateLike(cs, i, j)) {
            emit("[手机号]");
            i := j;
          } else {
            var k = i;
            while (k < j) {
              out.add(cs[k]);
              k += 1;
            };
            i := j;
          };
        };
        handled := true;
      };
      if (not handled) {
        out.add(c);
        i += 1;
      };
    };
    Text.fromIter(out.values());
  };

  // ------------------------------------------------- strict masking for exports

  let maskAddressWords : [Text] = ["address", "地址", "street", "avenue", "apartment", "街道", "小区", "号楼", "邮编", "postcode", "zip code"];
  let maskPaymentWords : [Text] = ["iban", "cvv", "cvc", "card number", "credit card", "银行卡", "信用卡", "卡号", "银行账号", "收款账号", "account number", "routing number", "swift code"];
  let maskKeyWords : [Text] = ["api key", "api_key", "apikey", "secret", "password", "密码", "密钥", "bearer ", "sk-", "private key", "token"];

  func isSegmentSeparator(c : Char) : Bool {
    c == '\n' or c == '。' or c == '；' or c == ';' or c == '，' or c == ',' or c == '!' or c == '?' or c == '！' or c == '？' or c == '|';
  };

  func isTokenChar(c : Char) : Bool {
    (c >= 'a' and c <= 'z') or (c >= 'A' and c <= 'Z') or (c >= '0' and c <= '9') or c == '_';
  };

  // Replaces runs of 32 or more token characters (keys, secrets, hashes) with a placeholder.
  func maskLongTokens(s : Text) : Text {
    let out = List.empty<Char>();
    let run = List.empty<Char>();
    func flushRun() {
      if (run.size() >= 32) {
        for (ch in "[密钥]".chars()) { out.add(ch) };
      } else {
        for (ch in run.values()) { out.add(ch) };
      };
      run.clear();
    };
    for (c in s.chars()) {
      if (isTokenChar(c)) { run.add(c) } else {
        flushRun();
        out.add(c);
      };
    };
    flushRun();
    Text.fromIter(out.values());
  };

  func maskSegment(s : Text) : Text {
    let lower = s.toLower();
    if (has(lower, maskKeyWords)) { "[密钥]" } else if (has(lower, maskPaymentWords)) { "[支付信息]" } else if (has(lower, maskAddressWords)) {
      "[地址]";
    } else { maskLongTokens(s) };
  };

  // Export-grade masking: phones, JIDs and amounts (maskText), then every clause that mentions an address,
  // payment detail or key is replaced by a placeholder, and long key-like tokens are removed.
  public func maskSensitive(t : Text) : Text {
    let src = maskText(t);
    let out = List.empty<Char>();
    let seg = List.empty<Char>();
    func flushSeg() {
      if (seg.size() > 0) {
        for (ch in maskSegment(Text.fromIter(seg.values())).chars()) { out.add(ch) };
        seg.clear();
      };
    };
    for (c in src.chars()) {
      if (isSegmentSeparator(c)) {
        flushSeg();
        out.add(c);
      } else { seg.add(c) };
    };
    flushSeg();
    Text.fromIter(out.values());
  };

  public func clip(t : Text, maxLen : Nat) : Text {
    let cs = t.toArray();
    if (cs.size() <= maxLen) { t } else { Text.fromIter(cs.sliceToArray(0, maxLen).values()) # "…" };
  };

  public func containsCjk(t : Text) : Bool {
    for (c in t.chars()) {
      let v = c.toNat32();
      if (v >= 0x4E00 and v <= 0x9FFF) { return true };
    };
    false;
  };

  // Normalized phone key: last 9 digits of the number before "@"/":" in a JID or phone string.
  // Returns "" for non-phone senders (display names, @lid or group ids, fewer than 7 digits).
  public func phoneKey(raw : Text) : Text {
    let lower = raw.toLower();
    if (lower.contains(#text "@lid") or lower.contains(#text "@g.us")) { return "" };
    let digits = List.empty<Char>();
    var stop = false;
    var bad = false;
    for (c in lower.chars()) {
      if (not stop) {
        if (c == '@' or c == ':') { stop := true } else if (c.isDigit()) { digits.add(c) } else if (c.isAlphabetic()) { bad := true };
      };
    };
    let ds = digits.toArray();
    let n = ds.size();
    if (bad or n < 7) { return "" };
    if (n > 9) { Text.fromIter(ds.sliceToArray(n.toInt() - 9, n).values()) } else { Text.fromIter(ds.values()) };
  };
};
