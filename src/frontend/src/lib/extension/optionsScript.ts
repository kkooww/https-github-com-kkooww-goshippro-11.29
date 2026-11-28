/** options.js: auto-sync settings, manual import/export, switch, status, export log. Placeholders __PACK_FORMAT__ and __DEFAULT_PACK_URL__ are replaced by index.ts. */
export const optionsScript = String.raw`/* WhatsApp 回复助手 - 设置页脚本。读写 chrome.storage.local;只通过后台下载知识包,不上传聊天内容。 */
(function () {
  "use strict";
  var PACK_FORMAT = __PACK_FORMAT__;
  var DEFAULT_URL = "__DEFAULT_PACK_URL__";
  var KEY_PACK = "waPack";
  var KEY_ENABLED = "waEnabled";
  var KEY_LOG = "waLog";
  var KEY_SYNC = "waSync";
  var KEY_SYNC_STATUS = "waSyncStatus";
  var store = chrome.storage.local;

  function $(id) { return document.getElementById(id); }
  function isText(v) { return typeof v === "string" && v.trim() !== ""; }
  function isTextOrNumber(v) { return isText(v) || typeof v === "number"; }
  function isTextList(v) {
    if (!Array.isArray(v)) { return false; }
    for (var i = 0; i < v.length; i++) { if (typeof v[i] !== "string") { return false; } }
    return true;
  }
  function isObject(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }

  function fmtDate(iso) {
    var t = Date.parse(iso);
    if (isNaN(t)) { return iso || "-"; }
    return new Date(t).toLocaleString("zh-CN", { hour12: false });
  }

  function showMsg(id, text, ok) {
    var box = $(id);
    box.textContent = text;
    box.className = "msg " + (ok ? "ok" : "bad");
  }

  /* ---------- 知识包校验 ---------- */
  function validatePack(p) {
    var errs = [];
    function bad(msg) { if (errs.length < 8) { errs.push(msg); } }
    if (!isObject(p)) { return ["文件内容不是知识包(最外层应为一个对象)。"]; }
    if (p.formatVersion !== PACK_FORMAT) { bad("formatVersion 应为 " + PACK_FORMAT + ",当前文件为 " + String(p.formatVersion) + "。"); }
    if (!isText(p.packVersion)) { bad("缺少 packVersion(知识包版本,文字)。"); }
    if (!isText(p.generatedAt) || isNaN(Date.parse(p.generatedAt))) { bad("generatedAt 缺失或不是有效的日期时间文字。"); }
    if (!Array.isArray(p.groups)) { bad("groups 应为数组。"); }
    else {
      p.groups.forEach(function (g, i) {
        if (!isObject(g) || !isText(g.groupName) || typeof g.customerName !== "string" || !isText(g.customerKey)) {
          bad("groups[" + i + "] 需要 groupName、customerName、customerKey。");
        }
      });
    }
    if (!Array.isArray(p.scenarios)) { bad("scenarios 应为数组。"); }
    else {
      p.scenarios.forEach(function (s, i) {
        var at = "scenarios[" + i + "]";
        if (!isObject(s)) { bad(at + " 应为对象。"); return; }
        if (!isText(s.id)) { bad(at + ".id 缺失。"); }
        if (!isText(s.customerKey)) { bad(at + ".customerKey 缺失(可填 common 表示通用)。"); }
        if (typeof s.topic !== "string" || typeof s.topicLabel !== "string") { bad(at + " 需要 topic 与 topicLabel 文字。"); }
        if (!isTextList(s.keywords)) { bad(at + ".keywords 应为文字数组。"); }
        if (typeof s.evidenceSufficient !== "boolean") { bad(at + ".evidenceSufficient 应为 true 或 false。"); }
        if (!Array.isArray(s.options)) { bad(at + ".options 应为数组。"); return; }
        s.options.forEach(function (o, j) {
          var oa = at + ".options[" + j + "]";
          if (!isObject(o)) { bad(oa + " 应为对象。"); return; }
          if (!isText(o.id) || typeof o.label !== "string" || typeof o.language !== "string" || typeof o.draft !== "string" || typeof o.rationaleZh !== "string") {
            bad(oa + " 需要 id、label、language、draft、rationaleZh。");
          }
          if (!Array.isArray(o.sources)) { bad(oa + ".sources 应为数组。"); return; }
          o.sources.forEach(function (x, k) {
            if (!isObject(x) || !isText(x.kind) || !isText(x.id) || typeof x.title !== "string" || typeof x.approvedStatus !== "string" || !isTextOrNumber(x.version)) {
              bad(oa + ".sources[" + k + "] 需要 kind、id、title、approvedStatus、version。");
            }
          });
        });
      });
    }
    if (!Array.isArray(p.mustEscalate)) { bad("mustEscalate 应为数组。"); }
    else {
      p.mustEscalate.forEach(function (m, i) {
        if (!isObject(m) || !isText(m.topic) || typeof m.label !== "string" || typeof m.reasonZh !== "string" || !isTextList(m.keywords)) {
          bad("mustEscalate[" + i + "] 需要 topic、label、reasonZh 和文字数组 keywords。");
        }
      });
    }
    return errs;
  }

  /* ---------- 状态展示 ---------- */
  function fmtMs(ms) { return typeof ms === "number" ? new Date(ms).toLocaleString("zh-CN", { hour12: false }) : "-"; }
  function renderSync(st) {
    var box = $("sync-msg");
    if (!st || !st.lastAttemptAt) { box.className = "msg"; box.textContent = ""; return; }
    if (st.ok) {
      showMsg("sync-msg", "同步成功(" + fmtMs(st.lastAttemptAt) + "):知识包 " + st.version + ",回复选项 " + (st.options || 0) + " 条,群组 " + (st.groups || 0) + " 个。", true);
    } else {
      showMsg("sync-msg", "同步失败(" + fmtMs(st.lastAttemptAt) + "):" + st.error + (st.lastSuccessAt ? "\n仍在使用上次成功同步的知识包(" + fmtMs(st.lastSuccessAt) + ")。" : ""), false);
    }
  }
  function renderStatus() {
    store.get([KEY_PACK, KEY_ENABLED, KEY_LOG, KEY_SYNC_STATUS]).then(function (r) {
      var pack = r[KEY_PACK];
      var enabled = r[KEY_ENABLED] !== false;
      var st = r[KEY_SYNC_STATUS];
      $("st-version").textContent = pack ? String(pack.packVersion) : "未导入";
      $("st-generated").textContent = pack ? fmtDate(pack.generatedAt) : "-";
      $("st-source").textContent = pack ? (pack.source === "sync" ? "自动同步" : "手动导入") : "-";
      $("st-synced").textContent = st && st.lastSuccessAt ? fmtMs(st.lastSuccessAt) : "从未同步";
      $("st-groups").textContent = pack && Array.isArray(pack.groups) ? String(pack.groups.length) : "0";
      $("st-switch").textContent = enabled ? "开" : "关";
      $("st-log").textContent = String(Array.isArray(r[KEY_LOG]) ? r[KEY_LOG].length : 0);
      $("btn-on").className = enabled ? "on" : "off";
      $("btn-off").className = enabled ? "off" : "on";
      $("btn-on").setAttribute("aria-pressed", enabled ? "true" : "false");
      $("btn-off").setAttribute("aria-pressed", enabled ? "false" : "true");
      renderSync(st);
    });
  }

  /* ---------- 自动同步设置 ---------- */
  function loadSyncForm() {
    store.get(KEY_SYNC).then(function (r) {
      var cfg = r[KEY_SYNC] || {};
      $("sync-address").value = cfg.address || (DEFAULT_URL.indexOf("__") === 0 ? "" : DEFAULT_URL);
      $("sync-key").value = cfg.key || "";
    });
  }
  function setSyncBusy(busy) {
    $("btn-sync-save").disabled = busy;
    $("btn-sync-now").disabled = busy;
    $("btn-sync-now").textContent = busy ? "同步中…" : "立即同步";
  }
  function requestSync() {
    setSyncBusy(true);
    showMsg("sync-msg", "正在从工作台下载最新知识包…", true);
    chrome.runtime.sendMessage({ type: "waSyncNow" }, function (st) {
      setSyncBusy(false);
      if (chrome.runtime.lastError || !st) {
        showMsg("sync-msg", "同步失败:插件后台没有响应,请在 chrome://extensions 里重新加载本插件后再试。", false);
        return;
      }
      renderStatus();
    });
  }
  function saveSync() {
    var address = $("sync-address").value.trim();
    var key = $("sync-key").value.trim();
    if (!address) { showMsg("sync-msg", "请先填写应用地址(工作台「插件页 → 自动同步」里的知识包地址)。", false); return; }
    if (!key) { showMsg("sync-msg", "请先填写访问密钥(在工作台「插件页 → 自动同步」新建)。", false); return; }
    var o = {};
    o[KEY_SYNC] = { address: address, key: key };
    store.set(o).then(requestSync);
  }
  function toggleKey() {
    var input = $("sync-key");
    var show = input.type === "password";
    input.type = show ? "text" : "password";
    $("btn-key-show").textContent = show ? "隐藏" : "显示";
    $("btn-key-show").setAttribute("aria-pressed", show ? "true" : "false");
  }

  function setEnabled(value) {
    var o = {};
    o[KEY_ENABLED] = value;
    store.set(o).then(renderStatus);
  }

  /* ---------- 导入 ---------- */
  function importPack() {
    var input = $("pack-file");
    var file = input.files && input.files[0];
    if (!file) { showMsg("import-msg", "请先选择知识包文件。", false); return; }
    file.text().then(function (raw) {
      var parsed;
      try { parsed = JSON.parse(raw); }
      catch (e) { showMsg("import-msg", "导入失败:文件不是有效的 JSON,请确认选的是从工作台导出的知识包。", false); return; }
      var errs = validatePack(parsed);
      if (errs.length) {
        showMsg("import-msg", "导入失败:知识包格式不正确,现有知识包没有改动。\n- " + errs.join("\n- "), false);
        return;
      }
      var o = {};
      parsed.source = "manual";
      o[KEY_PACK] = parsed;
      store.set(o).then(function () {
        showMsg("import-msg", "导入成功。版本:" + parsed.packVersion + ";生成时间:" + fmtDate(parsed.generatedAt) + ";群组 " + parsed.groups.length + " 个,场景 " + parsed.scenarios.length + " 个。", true);
        input.value = "";
        renderStatus();
      });
    }, function () {
      showMsg("import-msg", "导入失败:读取文件出错,请重新选择。", false);
    });
  }

  /* ---------- 记录导出与清空 ---------- */
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function stamp() {
    var d = new Date();
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + pad(d.getHours()) + pad(d.getMinutes());
  }
  function downloadJson(payload, name) {
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function exportPack() {
    store.get(KEY_PACK).then(function (r) {
      var pack = r[KEY_PACK];
      if (!pack) { showMsg("import-msg", "当前还没有知识包,无法导出。请先自动同步或手动导入。", false); return; }
      downloadJson(pack, "wa-reply-pack-" + String(pack.packVersion).replace(/[^\w.-]+/g, "_") + ".json");
      showMsg("import-msg", "已导出当前知识包(版本 " + pack.packVersion + "),可作为备份或在另一台电脑手动导入。", true);
    });
  }
  function exportLog() {
    store.get(KEY_LOG).then(function (r) {
      var list = Array.isArray(r[KEY_LOG]) ? r[KEY_LOG] : [];
      var records = list.map(function (x) {
        return {
          id: x.id,
          occurredAt: x.occurredAt,
          groupName: x.groupName,
          scenarioId: x.scenarioId,
          topic: x.topic,
          suggestionId: x.suggestionId,
          suggestionText: x.suggestionText,
          finalText: x.finalText
        };
      });
      var payload = { formatVersion: 1, exportedAt: new Date().toISOString(), records: records };
      downloadJson(payload, "wa-reply-log-" + stamp() + ".json");
      showMsg("log-msg", "已导出 " + records.length + " 条记录。", true);
    });
  }
  function clearLog() {
    if (!window.confirm("确定清空本地全部记录吗?清空后无法恢复,建议先导出。")) { return; }
    var o = {};
    o[KEY_LOG] = [];
    store.set(o).then(function () {
      showMsg("log-msg", "本地记录已清空。", true);
      renderStatus();
    });
  }

  $("btn-on").addEventListener("click", function () { setEnabled(true); });
  $("btn-off").addEventListener("click", function () { setEnabled(false); });
  $("btn-import").addEventListener("click", importPack);
  $("btn-pack-export").addEventListener("click", exportPack);
  $("btn-sync-save").addEventListener("click", saveSync);
  $("btn-sync-now").addEventListener("click", requestSync);
  $("btn-key-show").addEventListener("click", toggleKey);
  $("btn-export").addEventListener("click", exportLog);
  $("btn-clear").addEventListener("click", clearLog);
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area === "local" && (changes[KEY_PACK] || changes[KEY_ENABLED] || changes[KEY_LOG] || changes[KEY_SYNC_STATUS])) { renderStatus(); }
  });
  loadSyncForm();
  renderStatus();
})();
`;
