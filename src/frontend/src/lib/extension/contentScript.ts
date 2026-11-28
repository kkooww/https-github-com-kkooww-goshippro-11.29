/**
 * content.js of the extension (plain JavaScript, no build step).
 * Placeholder __PACK_FORMAT__ is replaced by index.ts. The script contains no
 * backticks and no dollar-brace sequences so it can live in String.raw.
 */
export const contentScript = String.raw`/* WhatsApp 回复助手 - 内容脚本。只读取当前打开聊天里已加载的可见内容,只把文字填入输入框,不联网、不上传。 */
(function () {
  "use strict";
  if (window.__waReplyHelperLoaded) { return; }
  window.__waReplyHelperLoaded = true;

  var PACK_FORMAT = __PACK_FORMAT__;
  var KEY_PACK = "waPack";
  var KEY_ENABLED = "waEnabled";
  var KEY_CURSORS = "waCursors";
  var KEY_LOG = "waLog";
  var HOUR = 3600 * 1000;
  var LOOKBACK_MS = 48 * HOUR;
  var RETAIN_MS = 14 * 24 * HOUR;
  var LOG_CAP = 2000;
  var IDLE_MS = 3000;
  var SETTLE_MS = 1200;
  var store = chrome.storage.local;

  var state = {
    ready: false,
    enabled: true,
    pack: null,
    cursors: {},
    session: null,
    view: null,
    notice: null,
    collapsed: false,
    panel: null,
    lastSig: "",
    timer: null,
    active: null
  };
  var logChain = Promise.resolve();

  /* ---------- 通用小工具 ---------- */
  function put(key, value) {
    var o = {};
    o[key] = value;
    return store.set(o);
  }
  function normName(s) {
    return String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
  }
  function hashText(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) { h = ((h << 5) + h + s.charCodeAt(i)) | 0; }
    return (h >>> 0).toString(36) + "-" + s.length;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text !== undefined) { e.textContent = text; }
    return e;
  }
  function fmtTime(ms) {
    var d = new Date(ms);
    function p(n) { return n < 10 ? "0" + n : "" + n; }
    return (d.getMonth() + 1) + "月" + d.getDate() + "日 " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function asArray(v) { return Array.isArray(v) ? v : []; }

  /* ---------- 日志脱敏 ---------- */
  var MONEY_RE = /(?:US\$|HK\$|[$¥￥€£]|RMB|USD|HKD|CNY|EUR)\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:万元|元|块钱|块|美元|美金|港币|港元|人民币|USD|RMB|HKD|CNY|EUR|dollars?|yuan)/gi;
  var PHONE_RE = /(?:\+\d{1,3}[\s-]?)?\d(?:[\s-]?\d){7,}/g;
  function maskText(s) {
    return String(s || "").replace(MONEY_RE, "[金额]").replace(PHONE_RE, "[电话]");
  }

  /* ---------- 读取页面(仅限当前聊天已加载的可见 DOM) ---------- */
  function readGroupName() {
    var header = document.querySelector("#main header");
    if (!header) { return ""; }
    var t = header.querySelector("span[title]");
    if (t) { return t.getAttribute("title") || t.textContent || ""; }
    var d = header.querySelector("span[dir='auto']");
    return d ? d.textContent || "" : "";
  }

  function parsePrePlain(s) {
    var open = s.indexOf("[");
    var close = s.indexOf("]");
    if (open < 0 || close < open) { return { time: null, sender: "" }; }
    var inside = s.slice(open + 1, close);
    var sender = s.slice(close + 1).trim().replace(/:\s*$/, "");
    var tm = /(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?|上午|下午)?/i.exec(inside);
    var dm = /(\d{1,4})[\/.\-年](\d{1,2})[\/.\-月](\d{1,4})/.exec(inside);
    if (!tm || !dm) { return { time: null, sender: sender }; }
    var a = parseInt(dm[1], 10);
    var b = parseInt(dm[2], 10);
    var c = parseInt(dm[3], 10);
    var y, m, d;
    if (a > 31) { y = a; m = b; d = c; }
    else {
      y = c < 100 ? c + 2000 : c;
      if (a > 12) { d = a; m = b; }
      else if (b > 12) { m = a; d = b; }
      else if (/^en-US/i.test(navigator.language || "")) { m = a; d = b; }
      else { d = a; m = b; }
    }
    var hh = parseInt(tm[1], 10);
    var mer = (tm[4] || "").toLowerCase();
    if ((mer.charAt(0) === "p" || mer === "下午") && hh < 12) { hh += 12; }
    if ((mer.charAt(0) === "a" || mer === "上午") && hh === 12) { hh = 0; }
    var ms = new Date(y, m - 1, d, hh, parseInt(tm[2], 10), tm[3] ? parseInt(tm[3], 10) : 0).getTime();
    return { time: isNaN(ms) ? null : ms, sender: sender };
  }

  var DELETED_RE = /此消息已被删除|你已删除此消息|已删除此消息|this message was deleted|you deleted this message/i;
  function isDeleted(row) {
    if (row.querySelector("[data-icon='recalled'], [data-icon='recalled-in'], [data-icon='recalled-out'], [data-icon='recalled-in-ic'], [data-icon='recalled-out-ic']")) { return true; }
    return !row.querySelector("span.selectable-text") && DELETED_RE.test(row.textContent || "");
  }

  function extractText(row) {
    var nodes = row.querySelectorAll("span.selectable-text");
    var parts = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.closest("[data-testid='quoted-message'], [aria-label^='Quoted'], [aria-label*='引用']")) { continue; }
      if (n.querySelector("span.selectable-text")) { continue; }
      var tx = (n.innerText || n.textContent || "").trim();
      if (tx) { parts.push(tx); }
    }
    return parts.join("\n");
  }

  function readMessages() {
    var rows = document.querySelectorAll("#main [data-id]");
    var out = [];
    var seenIds = {};
    var prevTime = 0;
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var id = row.getAttribute("data-id");
      if (!id || seenIds[id]) { continue; }
      seenIds[id] = true;
      if (isDeleted(row)) { continue; }
      var text = extractText(row);
      if (!text) { continue; }
      var metaEl = row.querySelector("[data-pre-plain-text]");
      var meta = parsePrePlain(metaEl ? metaEl.getAttribute("data-pre-plain-text") || "" : "");
      var time = meta.time || prevTime || Date.now();
      prevTime = time;
      var outgoing = id.indexOf("true_") === 0 || row.classList.contains("message-out") || !!row.querySelector(".message-out");
      out.push({ id: id, time: time, sender: meta.sender, text: text, hash: hashText(text), outgoing: outgoing });
    }
    return out;
  }

  function trailingRun(messages) {
    var run = [];
    var i = messages.length - 1;
    if (i < 0 || messages[i].outgoing) { return run; }
    var sender = messages[i].sender;
    while (i >= 0 && !messages[i].outgoing && messages[i].sender === sender) {
      run.unshift(messages[i]);
      i--;
    }
    return run;
  }

  /* ---------- 决策(纯本地代码) ---------- */
  function matched(textLower, keywords) {
    var hits = [];
    var list = asArray(keywords);
    for (var i = 0; i < list.length; i++) {
      var k = String(list[i] == null ? "" : list[i]).trim().toLowerCase();
      if (k && inText(textLower, k) && hits.indexOf(k) < 0) { hits.push(k); }
    }
    return hits;
  }
  function inText(textLower, k) {
    if (!/^[a-z0-9]+$/.test(k)) { return textLower.indexOf(k) >= 0; }
    var from = 0;
    while (true) {
      var idx = textLower.indexOf(k, from);
      if (idx < 0) { return false; }
      var before = idx === 0 ? "" : textLower.charAt(idx - 1);
      var after = textLower.charAt(idx + k.length);
      if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)) { return true; }
      from = idx + 1;
    }
  }
  function isApprovedStatus(s) {
    var v = String(s || "").trim().toLowerCase();
    return v === "approved" || v === "已批准" || v === "已通过" || v === "已审核" || v === "已确认";
  }
  function statusLabel(s) {
    return isApprovedStatus(s) ? "已批准" : (String(s || "").trim() || "状态未知");
  }
  function langLabel(l) {
    var v = String(l || "").toLowerCase();
    if (v === "zh" || v === "zh-cn" || v === "zh-hans" || v === "中文") { return "中文"; }
    if (v === "zh-tw" || v === "zh-hant" || v === "zh-hk") { return "繁体中文"; }
    if (v === "en" || v === "en-us" || v === "en-gb") { return "English"; }
    return l || "未标注语言";
  }
  function optionApproved(o) {
    var src = asArray(o && o.sources);
    if (!o || !String(o.draft || "").trim() || src.length === 0) { return false; }
    if (typeof o.expiresAtMs === "number" && o.expiresAtMs <= Date.now()) { return false; }
    for (var i = 0; i < src.length; i++) { if (!isApprovedStatus(src[i].approvedStatus)) { return false; } }
    return true;
  }

  function decide(text, customerKey) {
    var lower = text.toLowerCase();
    var esc = asArray(state.pack.mustEscalate);
    var bestEsc = null;
    var bestEscScore = 0;
    for (var i = 0; i < esc.length; i++) {
      var hits = matched(lower, esc[i].keywords);
      var score = 0;
      for (var j = 0; j < hits.length; j++) { score += hits[j].length; }
      if (hits.length && score > bestEscScore) { bestEsc = esc[i]; bestEscScore = score; }
    }
    if (bestEsc) { return { type: "escalate", item: bestEsc }; }

    var scenarios = asArray(state.pack.scenarios);
    var best = null;
    var bestScore = 0;
    var bestSpecific = false;
    for (var k = 0; k < scenarios.length; k++) {
      var s = scenarios[k];
      var specific = s.customerKey === customerKey;
      if (!specific && s.customerKey !== "common") { continue; }
      var h2 = matched(lower, s.keywords);
      if (!h2.length) { continue; }
      var sc = 0;
      for (var m = 0; m < h2.length; m++) { sc += h2[m].length; }
      if (sc > bestScore || (sc === bestScore && specific && !bestSpecific)) {
        best = s; bestScore = sc; bestSpecific = specific;
      }
    }
    if (!best || best.evidenceSufficient !== true) { return { type: "insufficient" }; }
    var options = asArray(best.options).filter(optionApproved).slice(0, 3);
    if (!options.length) { return { type: "insufficient" }; }
    return { type: "options", scenario: best, options: options };
  }

  /* ---------- 游标、去重与保留 ---------- */
  function getCursor(key) {
    if (!state.cursors[key]) { state.cursors[key] = { lastMessageId: "", lastMessageTime: "", seen: {} }; }
    if (!state.cursors[key].seen) { state.cursors[key].seen = {}; }
    return state.cursors[key];
  }
  function saveCursors() { return put(KEY_CURSORS, state.cursors).catch(function () {}); }

  function markDone(run) {
    var cur = getCursor(state.session.key);
    for (var i = 0; i < run.length; i++) {
      cur.seen[run[i].id] = { h: run[i].hash, t: run[i].time, done: true };
    }
    saveCursors();
  }

  /* 处理读取到的消息:更新去重表、清理 14 天前记录、48 小时回看删除、推进游标。返回是否有变化。 */
  function processMessages(messages) {
    var s = state.session;
    var cur = getCursor(s.key);
    var now = Date.now();
    var dirty = false;
    var loaded = {};
    var oldest = Infinity;
    var newest = null;
    for (var i = 0; i < messages.length; i++) {
      var m = messages[i];
      loaded[m.id] = true;
      if (m.time < oldest) { oldest = m.time; }
      if (!newest || m.time >= newest.time) { newest = m; }
      if (now - m.time > RETAIN_MS) { continue; }
      var old = cur.seen[m.id];
      if (!old || old.h !== m.hash) {
        cur.seen[m.id] = { h: m.hash, t: m.time, done: false };
        dirty = true;
      }
    }
    if (!s.lookbackDone && s.snapshot) {
      s.lookbackDone = true;
      var from = Date.parse(s.snapshot.lastMessageTime) - LOOKBACK_MS;
      var ids = Object.keys(cur.seen);
      for (var j = 0; j < ids.length; j++) {
        var e = cur.seen[ids[j]];
        if (!loaded[ids[j]] && e.t >= from && e.t >= oldest) { delete cur.seen[ids[j]]; dirty = true; }
      }
    }
    var keys = Object.keys(cur.seen);
    for (var p = 0; p < keys.length; p++) {
      if (now - cur.seen[keys[p]].t > RETAIN_MS) { delete cur.seen[keys[p]]; dirty = true; }
    }
    if (newest) {
      var iso = new Date(newest.time).toISOString();
      var curTime = cur.lastMessageTime ? Date.parse(cur.lastMessageTime) : 0;
      if (newest.time >= curTime && (cur.lastMessageId !== newest.id || cur.lastMessageTime !== iso)) {
        cur.lastMessageId = newest.id;
        cur.lastMessageTime = iso;
        dirty = true;
      }
    }
    if (dirty) { saveCursors(); }
    return { oldest: oldest === Infinity ? null : oldest };
  }

  /* ---------- 填入输入框与本地记录 ---------- */
  function findComposer() {
    var list = document.querySelectorAll("#main footer [contenteditable='true'][role='textbox']");
    if (!list.length) { list = document.querySelectorAll("#main footer [contenteditable='true']"); }
    return list.length ? list[list.length - 1] : null;
  }
  function composerText(c) {
    return (c.innerText || c.textContent || "").replace(/[\u200b\u200e\u200f]/g, "").trim();
  }
  function fillComposer(text) {
    var c = findComposer();
    if (!c) { return null; }
    c.focus();
    var sel = window.getSelection();
    var range = document.createRange();
    range.selectNodeContents(c);
    sel.removeAllRanges();
    sel.addRange(range);
    return document.execCommand("insertText", false, text) ? c : null;
  }
  function updateLog(fn) {
    logChain = logChain.then(function () {
      return store.get(KEY_LOG).then(function (r) {
        var log = asArray(r[KEY_LOG]);
        fn(log);
        if (log.length > LOG_CAP) { log.splice(0, log.length - LOG_CAP); }
        return put(KEY_LOG, log);
      });
    }).catch(function () {});
    return logChain;
  }
  function flushActive() {
    var a = state.active;
    if (!a) { return; }
    clearTimeout(a.timer);
    if (a.pending) {
      var txt = maskText(a.pending);
      var id = a.id;
      a.pending = "";
      updateLog(function (log) {
        for (var i = log.length - 1; i >= 0; i--) {
          if (log[i].id === id) { log[i].finalText = txt; break; }
        }
      });
    }
  }
  function stopTracking() {
    var a = state.active;
    if (!a) { return; }
    flushActive();
    a.composer.removeEventListener("input", a.onInput);
    state.active = null;
  }
  function startTracking(id, composer) {
    stopTracking();
    var a = { id: id, composer: composer, pending: "", timer: null, onInput: null };
    a.onInput = function () {
      var txt = composerText(composer);
      if (txt) {
        a.pending = txt;
        clearTimeout(a.timer);
        a.timer = setTimeout(flushActive, IDLE_MS);
      } else {
        stopTracking();
      }
    };
    composer.addEventListener("input", a.onInput);
    state.active = a;
  }

  function onFill(scenario, option, run) {
    var composer = fillComposer(option.draft);
    if (!composer) {
      state.notice = { text: "没有找到输入框,请先点开一个聊天窗口再试", bad: true };
      draw();
      return;
    }
    markDone(run);
    var rec = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      occurredAt: new Date().toISOString(),
      groupName: state.session.name,
      scenarioId: String(scenario.id),
      topic: String(scenario.topic),
      suggestionId: String(option.id),
      suggestionText: maskText(option.draft),
      finalText: maskText(option.draft)
    };
    updateLog(function (log) { log.push(rec); });
    startTracking(rec.id, composer);
    state.notice = { text: "已填入输入框,请检查或修改后,自己点发送", bad: false };
    draw();
  }

  /* ---------- 面板 ---------- */
  function removePanel() {
    if (state.panel && state.panel.parentNode) { state.panel.parentNode.removeChild(state.panel); }
    state.panel = null;
    state.lastSig = "";
  }

  function turnOff() {
    state.enabled = false;
    put(KEY_ENABLED, false).catch(function () {});
    teardown();
  }

  function buildHead() {
    var head = el("div", "wra-head");
    head.appendChild(el("span", "wra-title", "回复助手"));
    var sw = el("button", "wra-switch");
    sw.type = "button";
    sw.setAttribute("role", "switch");
    sw.setAttribute("aria-checked", "true");
    sw.setAttribute("aria-label", "总开关,当前为开,点击关闭");
    sw.setAttribute("data-ocid", "wra.switch");
    sw.appendChild(el("span", "", "开"));
    sw.appendChild(el("span", "wra-track"));
    sw.addEventListener("click", turnOff);
    head.appendChild(sw);
    var fold = el("button", "wra-iconbtn", state.collapsed ? "展开" : "收起");
    fold.type = "button";
    fold.addEventListener("click", function () { state.collapsed = !state.collapsed; draw(); });
    head.appendChild(fold);
    return head;
  }

  function buildOption(view, option) {
    var card = el("div", "wra-option");
    var head = el("div", "wra-option-head");
    head.appendChild(el("span", "wra-option-label", option.label || "回复建议"));
    head.appendChild(el("span", "wra-lang", langLabel(option.language)));
    card.appendChild(head);
    var draft = el("div", "wra-draft", option.draft);
    draft.title = option.draft;
    card.appendChild(draft);
    var src = asArray(option.sources).map(function (x) {
      return (x.title || x.id || "来源") + "(" + statusLabel(x.approvedStatus) + (x.version ? ",版本 " + x.version : "") + ")";
    }).join(";");
    card.appendChild(el("div", "wra-source", "依据:" + src));
    if (option.rationaleZh) { card.appendChild(el("div", "wra-why", "说明:" + option.rationaleZh)); }
    var btn = el("button", "wra-fill", "填入");
    btn.type = "button";
    btn.setAttribute("data-ocid", "wra.fill");
    btn.addEventListener("click", function () { onFill(view.scenario, option, view.run); });
    card.appendChild(btn);
    return card;
  }

  function buildBody(v) {
    var body = el("div", "wra-body");
    body.appendChild(el("div", "wra-meta", "群组:" + v.groupName + (v.customerName ? " · 客户:" + v.customerName : "")));
    if (v.gap) {
      var badge = el("div", "wra-badge");
      badge.appendChild(el("strong", "", "同步记录未见"));
      badge.appendChild(document.createTextNode(v.gap));
      body.appendChild(badge);
    }
    if (v.type === "loading") {
      body.appendChild(el("div", "wra-idle", "正在读取当前聊天……"));
    } else if (v.type === "idle") {
      body.appendChild(el("div", "wra-idle", v.idleText));
    } else if (v.type === "escalate") {
      var b = el("div", "wra-banner wra-banner-red");
      b.setAttribute("role", "alert");
      b.appendChild(el("strong", "", "须转人工"));
      b.appendChild(el("div", "", "主题:" + (v.item.label || v.item.topic || "")));
      b.appendChild(el("div", "", v.item.reasonZh || ""));
      body.appendChild(b);
    } else if (v.type === "insufficient") {
      var b2 = el("div", "wra-banner wra-banner-amber");
      b2.appendChild(el("strong", "", "依据不足,请转人工"));
      body.appendChild(b2);
    } else if (v.type === "options") {
      body.appendChild(el("div", "wra-topic", "场景:" + (v.scenario.topicLabel || v.scenario.topic)));
      for (var i = 0; i < v.options.length; i++) { body.appendChild(buildOption(v, v.options[i])); }
    }
    if (v.run && v.run.length && v.type !== "idle" && v.type !== "loading") {
      var skip = el("button", "wra-link", "忽略这条问题");
      skip.type = "button";
      skip.setAttribute("data-ocid", "wra.ignore");
      skip.addEventListener("click", function () {
        markDone(v.run);
        state.view = { type: "idle", groupName: v.groupName, customerName: v.customerName, gap: v.gap, idleText: "已忽略,等待下一条客户消息。", key: "" };
        draw();
      });
      body.appendChild(skip);
    }
    if (state.notice) {
      body.appendChild(el("div", state.notice.bad ? "wra-notice wra-notice-bad" : "wra-notice", state.notice.text));
    }
    return body;
  }

  function draw() {
    var v = state.view;
    if (!state.enabled || !v) { return; }
    var sig = JSON.stringify([v.type, v.key, v.gap, v.groupName, v.idleText, state.collapsed, state.notice]);
    if (sig === state.lastSig && state.panel && document.body.contains(state.panel)) { return; }
    var panel = el("div", "wra-panel");
    panel.setAttribute("data-wra-panel", "1");
    panel.appendChild(buildHead());
    if (!state.collapsed) {
      panel.appendChild(buildBody(v));
      panel.appendChild(el("div", "wra-foot", "只会填入输入框,请你检查后手动发送。"));
    }
    if (state.panel && state.panel.parentNode) { state.panel.parentNode.removeChild(state.panel); }
    document.body.appendChild(panel);
    state.panel = panel;
    state.lastSig = sig;
  }

  /* ---------- 主流程 ---------- */
  function endSession() {
    stopTracking();
    state.session = null;
    state.view = null;
    state.notice = null;
  }
  function teardown() {
    endSession();
    removePanel();
  }
  function findGroup(norm) {
    var groups = asArray(state.pack && state.pack.groups);
    for (var i = 0; i < groups.length; i++) {
      if (normName(groups[i].groupName) === norm) { return groups[i]; }
    }
    return null;
  }

  function refresh() {
    if (!state.ready) { return; }
    if (!state.enabled) { teardown(); return; }
    var name = readGroupName();
    var norm = normName(name);
    var group = state.pack && state.pack.formatVersion === PACK_FORMAT && norm ? findGroup(norm) : null;
    if (!group) { endSession(); removePanel(); return; }

    if (!state.session || state.session.key !== norm) {
      endSession();
      var existing = state.cursors[norm];
      state.session = {
        key: norm,
        name: String(group.groupName),
        openedAt: Date.now(),
        lookbackDone: false,
        snapshot: existing && existing.lastMessageTime ? { lastMessageId: existing.lastMessageId, lastMessageTime: existing.lastMessageTime } : null
      };
    }
    var base = { groupName: state.session.name, customerName: String(group.customerName || ""), gap: "", key: "", run: [] };
    if (Date.now() - state.session.openedAt < SETTLE_MS) {
      base.type = "loading";
      state.view = base;
      draw();
      schedule(SETTLE_MS);
      return;
    }

    var messages = readMessages();
    var info = processMessages(messages);
    if (state.session.snapshot && info.oldest !== null) {
      var threshold = Date.parse(state.session.snapshot.lastMessageTime) - LOOKBACK_MS;
      if (info.oldest > threshold) {
        base.gap = "已载入的消息最早是 " + fmtTime(info.oldest) + ",上次读到的位置前 48 小时(" + fmtTime(threshold) + ")起的消息未载入。未载入的这段不会给建议,也不代表没人回复。";
      }
    }

    var run = trailingRun(messages);
    var cur = getCursor(state.session.key);
    var key = run.map(function (m) { return m.id + ":" + m.hash; }).join("|");
    var fresh = run.length > 0 && Date.now() - run[run.length - 1].time <= RETAIN_MS;
    var pendingRun = false;
    for (var i = 0; i < run.length; i++) {
      var e = cur.seen[run[i].id];
      if (!e || e.h !== run[i].hash || !e.done) { pendingRun = true; }
    }
    var shown = state.view && state.view.key === key && state.view.type !== "idle" && state.view.type !== "loading";
    if (shown) {
      state.view.gap = base.gap;
      state.view.groupName = base.groupName;
      state.view.customerName = base.customerName;
    } else if (!run.length || !fresh) {
      base.type = "idle";
      base.idleText = "最近没有需要回复的客户消息。";
      state.view = base;
      state.notice = null;
    } else if (!pendingRun) {
      base.type = "idle";
      base.key = "";
      base.idleText = "这条客户消息已处理过。";
      state.view = base;
      state.notice = null;
    } else {
      var d = decide(run.map(function (m) { return m.text; }).join("\n"), String(group.customerKey));
      d.key = key;
      d.run = run;
      d.groupName = base.groupName;
      d.customerName = base.customerName;
      d.gap = base.gap;
      state.view = d;
      state.notice = null;
    }
    draw();
  }

  function schedule(delay) {
    clearTimeout(state.timer);
    state.timer = setTimeout(refresh, delay || 600);
  }

  function load() {
    return store.get([KEY_PACK, KEY_ENABLED, KEY_CURSORS]).then(function (r) {
      state.pack = r[KEY_PACK] || null;
      state.enabled = r[KEY_ENABLED] !== false;
      state.cursors = r[KEY_CURSORS] || {};
      state.ready = true;
    });
  }

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== "local") { return; }
    if (changes[KEY_ENABLED]) { state.enabled = changes[KEY_ENABLED].newValue !== false; }
    if (changes[KEY_PACK]) { state.pack = changes[KEY_PACK].newValue || null; state.view = null; state.session = null; }
    if (changes[KEY_ENABLED] || changes[KEY_PACK]) { schedule(100); }
  });

  /* 通知后台:WhatsApp 网页版已打开,可检查知识包更新。只发送这个信号,不含任何聊天内容。 */
  try {
    chrome.runtime.sendMessage({ type: "waWhatsAppOpened" }, function () { void chrome.runtime.lastError; });
  } catch (e) { /* 插件刚更新时可能暂时无法通信,忽略 */ }

  load().then(function () {
    refresh();
    var observer = new MutationObserver(function (records) {
      if (!state.enabled) { return; }
      for (var i = 0; i < records.length; i++) {
        if (!state.panel || !state.panel.contains(records[i].target)) { schedule(600); return; }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    setInterval(function () { if (state.enabled) { schedule(100); } }, 3000);
  });
})();
`;
