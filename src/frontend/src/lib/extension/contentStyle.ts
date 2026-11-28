/** content.css: styles of the floating panel injected into web.whatsapp.com. */
export const contentStyle = String.raw`.wra-panel {
  position: fixed;
  right: 20px;
  bottom: 84px;
  z-index: 2147483000;
  width: 340px;
  max-height: 62vh;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  background: #ffffff;
  color: #1f2933;
  border: 1px solid #d5dbe1;
  border-radius: 12px;
  box-shadow: 0 8px 28px rgba(15, 23, 42, 0.22);
  font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif;
  font-size: 13px;
  line-height: 1.5;
}
.wra-panel * { box-sizing: border-box; }
.wra-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  background: #0f5c4d;
  color: #ffffff;
  border-radius: 11px 11px 0 0;
}
.wra-title { flex: 1; font-weight: 700; font-size: 14px; }
.wra-iconbtn {
  border: 0;
  background: rgba(255, 255, 255, 0.16);
  color: #ffffff;
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 12px;
  cursor: pointer;
}
.wra-iconbtn:hover { background: rgba(255, 255, 255, 0.3); }
.wra-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 0;
  background: transparent;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}
.wra-track {
  width: 32px;
  height: 18px;
  border-radius: 9px;
  background: #5fd39a;
  position: relative;
}
.wra-track::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 16px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #ffffff;
}
.wra-body { padding: 10px 12px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; }
.wra-meta { color: #52606d; font-size: 12px; }
.wra-badge {
  background: #fff4d6;
  color: #7a4b00;
  border: 1px solid #f0c36d;
  border-radius: 8px;
  padding: 6px 8px;
  font-size: 12px;
}
.wra-badge strong { display: block; font-size: 13px; }
.wra-banner {
  border-radius: 10px;
  padding: 12px;
  font-size: 13px;
}
.wra-banner strong { display: block; font-size: 18px; margin-bottom: 4px; letter-spacing: 1px; }
.wra-banner-red { background: #d92d20; color: #ffffff; }
.wra-banner-amber { background: #b54708; color: #ffffff; }
.wra-idle { color: #52606d; padding: 6px 0; }
.wra-topic { font-weight: 700; color: #0f5c4d; }
.wra-option {
  border: 1px solid #d5dbe1;
  border-radius: 10px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  background: #f8fafb;
}
.wra-option-head { display: flex; align-items: center; gap: 6px; }
.wra-option-label { font-weight: 700; flex: 1; min-width: 0; overflow-wrap: anywhere; }
.wra-lang {
  font-size: 11px;
  background: #e3f1ed;
  color: #0f5c4d;
  border-radius: 999px;
  padding: 0 8px;
  white-space: nowrap;
}
.wra-draft {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
  color: #1f2933;
}
.wra-source, .wra-why { font-size: 11px; color: #52606d; overflow-wrap: anywhere; }
.wra-fill {
  align-self: flex-start;
  border: 0;
  background: #0f5c4d;
  color: #ffffff;
  border-radius: 8px;
  padding: 5px 16px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.wra-fill:hover { background: #0b4a3e; }
.wra-link {
  align-self: flex-start;
  border: 0;
  background: transparent;
  color: #52606d;
  text-decoration: underline;
  font-size: 12px;
  cursor: pointer;
  padding: 0;
}
.wra-notice { font-size: 12px; color: #0f5c4d; font-weight: 600; }
.wra-notice-bad { color: #d92d20; }
.wra-foot {
  padding: 6px 12px;
  border-top: 1px solid #e4e7eb;
  color: #7b8794;
  font-size: 11px;
}
.wra-panel button:focus-visible { outline: 2px solid #f5b301; outline-offset: 2px; }
`;
