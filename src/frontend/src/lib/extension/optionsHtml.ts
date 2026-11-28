/** options.html: opened in a tab. Placeholder __APP_NAME__ is replaced by index.ts. */
export const optionsHtml = String.raw`<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>WhatsApp 回复助手 - 设置</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: #eef2f1;
      color: #1f2933;
      font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif;
      font-size: 15px;
      line-height: 1.65;
    }
    header { background: #0f5c4d; color: #ffffff; padding: 22px 0; }
    .wrap { max-width: 860px; margin: 0 auto; padding: 0 20px; }
    h1 { margin: 0; font-size: 22px; }
    header p { margin: 4px 0 0; opacity: 0.85; font-size: 13px; }
    main { padding: 20px 0 48px; display: grid; gap: 16px; }
    section { background: #ffffff; border: 1px solid #d5dbe1; border-radius: 12px; padding: 18px 20px; }
    h2 { margin: 0 0 12px; font-size: 17px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
    .stat { background: #f5f8f7; border-radius: 10px; padding: 10px 12px; }
    .stat span { display: block; font-size: 12px; color: #52606d; }
    .stat strong { font-size: 16px; overflow-wrap: anywhere; }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    button, .filebtn {
      font: inherit;
      border: 1px solid #0f5c4d;
      background: #0f5c4d;
      color: #ffffff;
      border-radius: 8px;
      padding: 7px 16px;
      cursor: pointer;
    }
    button.secondary { background: #ffffff; color: #0f5c4d; }
    button.danger { background: #ffffff; color: #b42318; border-color: #b42318; }
    button:focus-visible, input:focus-visible { outline: 3px solid #f5b301; outline-offset: 2px; }
    button:disabled { opacity: 0.5; cursor: default; }
    input[type="file"] { max-width: 100%; }
    .field { margin-bottom: 12px; }
    .field label { display: block; font-weight: 600; font-size: 14px; margin-bottom: 4px; }
    .field .hint { margin: 4px 0 0; }
    input[type="url"], input[type="password"], input[type="text"] {
      font: inherit; width: 100%; max-width: 560px; padding: 7px 10px;
      border: 1px solid #9aa5b1; border-radius: 8px; background: #ffffff; color: #1f2933;
    }
    .row input[type="password"], .row input[type="text"] { flex: 1 1 320px; }
    .msg { margin-top: 10px; padding: 9px 12px; border-radius: 8px; font-size: 14px; display: none; white-space: pre-wrap; }
    .msg.ok { display: block; background: #e3f6ec; color: #0b5d34; }
    .msg.bad { display: block; background: #fdeceb; color: #b42318; }
    .switch { display: inline-flex; align-items: center; gap: 10px; }
    .switch button { min-width: 72px; }
    .switch .on { background: #0f5c4d; color: #ffffff; }
    .switch .off { background: #ffffff; color: #52606d; border-color: #9aa5b1; }
    ul { margin: 0; padding-left: 20px; }
    li { margin: 3px 0; }
    .hint { color: #52606d; font-size: 13px; margin: 0 0 10px; }
  </style>
</head>
<body>
  <header>
    <div class="wrap">
      <h1>WhatsApp 回复助手 · 设置</h1>
      <p>__APP_NAME__ 配套插件。只在 web.whatsapp.com 工作;只从工作台下载知识包,聊天内容和记录留在本机,不上传、不自动发送。</p>
    </div>
  </header>
  <main class="wrap">
    <section aria-labelledby="h-status">
      <h2 id="h-status">当前状态</h2>
      <div class="grid">
        <div class="stat"><span>知识包版本</span><strong id="st-version">未导入</strong></div>
        <div class="stat"><span>知识包生成时间</span><strong id="st-generated">-</strong></div>
        <div class="stat"><span>知识包来源</span><strong id="st-source">-</strong></div>
        <div class="stat"><span>上次成功同步</span><strong id="st-synced">从未同步</strong></div>
        <div class="stat"><span>已配置群组数</span><strong id="st-groups">0</strong></div>
        <div class="stat"><span>总开关</span><strong id="st-switch">-</strong></div>
        <div class="stat"><span>本地记录条数</span><strong id="st-log">0</strong></div>
      </div>
    </section>

    <section aria-labelledby="h-sync">
      <h2 id="h-sync">自动同步</h2>
      <p class="hint">只需填写一次。之后每次打开 web.whatsapp.com 时、以及每隔 30 分钟,插件会自动从工作台下载最新的已批准知识包。插件只下载知识包,不会上传任何聊天内容。</p>
      <div class="field">
        <label for="sync-address">应用地址(知识包地址)</label>
        <input type="url" id="sync-address" autocomplete="off" spellcheck="false" placeholder="https://xxxxx.raw.icp0.io/plugin/pack" data-ocid="ext.sync_address_input">
        <p class="hint">在工作台「插件页 → 自动同步」复制「知识包地址」粘贴到这里。</p>
      </div>
      <div class="field">
        <label for="sync-key">访问密钥</label>
        <div class="row">
          <input type="password" id="sync-key" autocomplete="off" spellcheck="false" placeholder="在工作台新建访问密钥后粘贴" data-ocid="ext.sync_key_input">
          <button type="button" id="btn-key-show" class="secondary" aria-pressed="false">显示</button>
        </div>
      </div>
      <div class="row">
        <button type="button" id="btn-sync-save" data-ocid="ext.sync_save_button">保存并同步</button>
        <button type="button" id="btn-sync-now" class="secondary" data-ocid="ext.sync_now_button">立即同步</button>
      </div>
      <div id="sync-msg" class="msg" role="status" data-ocid="ext.sync_status"></div>
    </section>

    <section aria-labelledby="h-switch">
      <h2 id="h-switch">总开关</h2>
      <p class="hint">关闭后,插件不再读取聊天内容,也不会显示面板。设置会保存,刷新网页后依然有效。</p>
      <div class="switch">
        <button type="button" id="btn-on" class="off" data-ocid="ext.switch_on">开</button>
        <button type="button" id="btn-off" class="off" data-ocid="ext.switch_off">关</button>
      </div>
    </section>

    <section aria-labelledby="h-import">
      <h2 id="h-import">手动导入 / 导出知识包(备用)</h2>
      <p class="hint">自动同步不可用时(例如网络受限),可选择从工作台导出的知识包 JSON 文件手动导入。导入前会先检查格式;格式不对时不会覆盖现有知识包。下次自动同步成功时会换成工作台的最新版本。</p>
      <div class="row">
        <input type="file" id="pack-file" accept=".json,application/json" aria-label="选择知识包文件">
        <button type="button" id="btn-import" data-ocid="ext.import_button">导入知识包</button>
        <button type="button" id="btn-pack-export" class="secondary" data-ocid="ext.pack_export_button">导出当前知识包</button>
      </div>
      <div id="import-msg" class="msg" role="status"></div>
    </section>

    <section aria-labelledby="h-log">
      <h2 id="h-log">本地记录</h2>
      <p class="hint">每次点「填入」都会在本机留一条记录(电话号码和金额已打码),最多保留 2000 条。每天更新时导出,再导入工作台。</p>
      <div class="row">
        <button type="button" id="btn-export" class="secondary" data-ocid="ext.export_button">导出记录</button>
        <button type="button" id="btn-clear" class="danger" data-ocid="ext.clear_button">清空记录</button>
      </div>
      <div id="log-msg" class="msg" role="status"></div>
    </section>

    <section aria-labelledby="h-guide">
      <h2 id="h-guide">使用建议</h2>
      <ul>
        <li>先做 1 到 2 周的「影子运行」:照常手工回复客户,同时看面板给出的建议,对比并随时记下哪里不准,再决定是否正式使用。</li>
        <li>只有群名与知识包里的群名完全一致(忽略首尾空格、多余空格和大小写)时,面板才会出现;不在名单内的群什么都不显示。</li>
        <li>出现红色「须转人工」时请自己处理;出现「依据不足,请转人工」说明知识包里没有可靠依据。</li>
        <li>「填入」只会把文字放进输入框,请检查或修改后自己点发送。</li>
        <li>标出「同步记录未见」的时间段,说明那段消息页面上没加载,插件不会对它给建议,也不代表没人回复。</li>
        <li>每天:在工作台上传增量、审核批准,插件会自动同步最新知识包;同时在这里导出记录并导入工作台。</li>
      </ul>
    </section>
  </main>
  <script src="options.js"></script>
</body>
</html>
`;
