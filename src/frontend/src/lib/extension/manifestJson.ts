/**
 * manifest.json of the Chrome Manifest V3 extension. Content script only on web.whatsapp.com;
 * the background worker only downloads the pack from the app (placeholder __APP_HOST_PERMISSION__).
 */
export const manifestJson = String.raw`{
  "manifest_version": 3,
  "name": "WhatsApp 回复助手(人工审核版)",
  "version": "1.1.0",
  "description": "在 WhatsApp 网页版中,按工作台已审核的知识包给出回复建议。只填入输入框,由你检查后手动发送;只从工作台下载知识包,聊天内容留在本机,不上传、不自动发送。",
  "minimum_chrome_version": "102",
  "permissions": ["storage", "alarms"],
  "host_permissions": [
    "https://web.whatsapp.com/*",
    "__APP_HOST_PERMISSION__",
    "https://*.raw.icp0.io/*"
  ],
  "background": {
    "service_worker": "background.js"
  },
  "content_scripts": [
    {
      "matches": ["https://web.whatsapp.com/*"],
      "js": ["content.js"],
      "css": ["content.css"],
      "run_at": "document_idle"
    }
  ],
  "options_ui": {
    "page": "options.html",
    "open_in_tab": true
  }
}
`;
