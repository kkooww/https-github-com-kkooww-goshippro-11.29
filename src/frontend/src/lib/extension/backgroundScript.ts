/**
 * background.js: service worker that downloads the latest pack from the app.
 * It only sends GET with the access key; it never reads or uploads chat content.
 * Placeholder __PACK_FORMAT__ is replaced by index.ts. No backticks or dollar-brace (String.raw).
 */
export const backgroundScript = String.raw`/* WhatsApp 回复助手 - 后台同步。只从工作台下载知识包,不上传任何聊天内容。 */
"use strict";
var PACK_FORMAT = __PACK_FORMAT__;
var KEY_PACK = "waPack";
var KEY_SYNC = "waSync";
var KEY_SYNC_STATUS = "waSyncStatus";
var ALARM = "waPackSync";
var PERIOD_MIN = 30;
var OPEN_MIN_GAP_MS = 5 * 60 * 1000;
var TIMEOUT_MS = 30000;
var PACK_PATH = "/plugin/pack";
var COMMON = "common";
var GENERAL_SCOPE = "通用";
var store = chrome.storage.local;
var running = null;

/* 与工作台流水线的话题关键词一致(只含可给建议的话题;须转人工话题由 mustEscalate 提供)。 */
var TOPIC_KEYWORDS = {
  "物流/发货进度": ["物流", "快递", "发货", "单号", "运单", "追踪", "派送", "签收", "tracking", "shipment", "shipping", "parcel", "courier", "delivered", "dispatch"],
  "下单/订单处理": ["下单", "订单", "订货", "改单", "修改订单", "order", "purchase", "po"],
  "产品/规格咨询": ["规格", "型号", "尺寸", "材质", "参数", "样品", "产品", "spec", "model", "size", "material", "sample", "product"],
  "资料/文件提供": ["文件", "资料", "证书", "报关", "清关", "单据", "document", "certificate", "customs", "paperwork", "file"],
  "售后/质量问题": ["质量", "破损", "坏了", "少件", "漏发", "错发", "售后", "damaged", "broken", "missing item", "wrong item", "defect", "quality"]
};

function isText(v) { return typeof v === "string" && v.trim() !== ""; }
function asArray(v) { return Array.isArray(v) ? v : []; }
function put(key, value) { var o = {}; o[key] = value; return store.set(o); }

function ensureAlarm() {
  return chrome.alarms.get(ALARM).then(function (a) {
    if (!a) { return chrome.alarms.create(ALARM, { delayInMinutes: 1, periodInMinutes: PERIOD_MIN }); }
  });
}

/* 用户填写的应用地址:可以是完整的知识包地址,也可以只是域名。 */
function packUrl(address) {
  var raw = String(address || "").trim();
  if (!/^https?:\/\//i.test(raw)) { raw = "https://" + raw; }
  var u = new URL(raw);
  var path = u.pathname.replace(/\/+$/, "");
  if (path.slice(-PACK_PATH.length) !== PACK_PATH) { u.pathname = path + PACK_PATH; }
  u.searchParams.delete("key");
  return u.toString();
}

/* 服务器知识包 -> 插件内部格式(与手动导入的 JSON 相同)。 */
function convert(server) {
  if (!server || typeof server !== "object" || !isText(server.version) || !Array.isArray(server.options) || !Array.isArray(server.groups) || !Array.isArray(server.mustEscalate)) {
    throw new Error("工作台返回的知识包格式不正确,请确认填写的是工作台「插件页」显示的地址。");
  }
  var generatedMs = typeof server.generatedAtMs === "number" ? server.generatedAtMs : Date.now();
  var groups = [];
  server.groups.forEach(function (g) {
    if (!g || !isText(g.groupName)) { return; }
    var key = isText(g.groupRef) ? g.groupRef : (isText(g.customerKey) ? g.customerKey : "group:" + g.groupName.trim().toLowerCase());
    groups.push({ groupName: g.groupName, customerName: String(g.customerName || ""), customerKey: key });
  });
  var byKey = {};
  var scenarios = [];
  var now = Date.now();
  server.options.forEach(function (o) {
    if (!o || !isText(o.draftText)) { return; }
    if (typeof o.expiresAtMs === "number" && o.expiresAtMs <= now) { return; }
    var customerKey = !isText(o.groupRef) || o.groupRef === GENERAL_SCOPE ? COMMON : o.groupRef;
    var topic = String(o.topic || "一般咨询");
    var id = customerKey + "|" + topic;
    var s = byKey[id];
    if (!s) {
      var words = TOPIC_KEYWORDS[topic] || topic.split("/").filter(function (w) { return w.trim().length >= 2; });
      s = { id: id, customerKey: customerKey, topic: topic, topicLabel: topic, keywords: words.slice(), evidenceSufficient: true, options: [] };
      byKey[id] = s;
      scenarios.push(s);
    }
    s.options.push({
      id: String(o.id),
      label: String(o.scenario || "回复建议"),
      language: String(o.language || ""),
      draft: o.draftText,
      rationaleZh: String(o.rationaleZh || ""),
      expiresAtMs: typeof o.expiresAtMs === "number" ? o.expiresAtMs : null,
      sources: [{ kind: "option", id: String(o.id), title: String(o.basisSummary || "已批准回复选项 #" + o.id), approvedStatus: "approved", version: server.version }]
    });
  });
  var mustEscalate = server.mustEscalate.filter(function (m) { return m && isText(m.topic); }).map(function (m) {
    return { topic: m.topic, label: String(m.titleZh || m.topic), keywords: asArray(m.keywords).filter(isText), reasonZh: "该话题须由有权拍板的人员处理,插件不给回复建议。" };
  });
  return { formatVersion: PACK_FORMAT, packVersion: server.version, generatedAt: new Date(generatedMs).toISOString(), source: "sync", groups: groups, scenarios: scenarios, mustEscalate: mustEscalate };
}

function fail(prev, message, code) {
  var st = { lastAttemptAt: Date.now(), lastSuccessAt: prev.lastSuccessAt || null, version: prev.version || "", ok: false, code: code, error: message };
  return put(KEY_SYNC_STATUS, st).then(function () { return st; });
}

function syncNow(reason) {
  if (running) { return running; }
  running = store.get([KEY_SYNC, KEY_SYNC_STATUS]).then(function (r) {
    var cfg = r[KEY_SYNC] || {};
    var prev = r[KEY_SYNC_STATUS] || {};
    if (!isText(cfg.address)) { return fail(prev, "尚未填写应用地址:请在插件设置页粘贴工作台「插件页」显示的知识包地址。", "no_address"); }
    if (!isText(cfg.key)) { return fail(prev, "尚未填写访问密钥:请在工作台「插件页 → 自动同步」新建访问密钥,并粘贴到插件设置页。", "no_key"); }
    var url;
    try { url = packUrl(cfg.address); }
    catch (e) { return fail(prev, "应用地址格式不正确,请重新粘贴工作台「插件页」显示的地址。", "bad_address"); }
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS);
    return fetch(url, { method: "GET", headers: { "x-plugin-key": cfg.key.trim() }, cache: "no-store", credentials: "omit", signal: ctrl.signal }).then(function (res) {
      clearTimeout(timer);
      if (res.status === 401) { return fail(prev, "访问密钥错误或已撤销:请在工作台「插件页 → 自动同步」新建访问密钥,再粘贴到插件设置页。", "unauthorized"); }
      if (res.status === 404) { return fail(prev, "应用地址不对(找不到知识包):请重新粘贴工作台「插件页」显示的地址。", "not_found"); }
      if (!res.ok) { return fail(prev, "同步失败:工作台返回 HTTP " + res.status + ",稍后会自动重试,也可点「立即同步」。", "http_" + res.status); }
      return res.json().then(function (json) {
        var pack = convert(json);
        return put(KEY_PACK, pack).then(function () {
          var st = { lastAttemptAt: Date.now(), lastSuccessAt: Date.now(), version: pack.packVersion, ok: true, code: "ok", error: "", reason: reason, options: pack.scenarios.reduce(function (n, s) { return n + s.options.length; }, 0), groups: pack.groups.length };
          return put(KEY_SYNC_STATUS, st).then(function () { return st; });
        });
      }).catch(function (e) {
        return fail(prev, e && e.message ? e.message : "工作台返回的内容无法解析。", "bad_pack");
      });
    }, function () {
      clearTimeout(timer);
      return fail(prev, "无法连接工作台:请检查应用地址是否正确、网络是否正常。现有知识包保持不变。", "network");
    });
  }).finally(function () { running = null; });
  return running;
}

chrome.runtime.onInstalled.addListener(function () { ensureAlarm(); syncNow("install"); });
chrome.runtime.onStartup.addListener(function () { ensureAlarm(); });
chrome.alarms.onAlarm.addListener(function (a) { if (a.name === ALARM) { syncNow("alarm"); } });

chrome.runtime.onMessage.addListener(function (msg, sender, reply) {
  if (!msg || typeof msg.type !== "string") { return false; }
  if (msg.type === "waSyncNow") {
    ensureAlarm();
    syncNow("manual").then(reply);
    return true;
  }
  if (msg.type === "waWhatsAppOpened") {
    ensureAlarm();
    store.get(KEY_SYNC_STATUS).then(function (r) {
      var st = r[KEY_SYNC_STATUS] || {};
      if (!st.lastAttemptAt || Date.now() - st.lastAttemptAt > OPEN_MIN_GAP_MS) { syncNow("open"); }
    });
    return false;
  }
  return false;
});
`;
