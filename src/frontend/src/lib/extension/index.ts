import { backgroundScript } from "./backgroundScript";
import { contentScript } from "./contentScript";
import { contentStyle } from "./contentStyle";
import { manifestJson } from "./manifestJson";
import { optionsHtml } from "./optionsHtml";
import { optionsScript } from "./optionsScript";
import { readme } from "./readme";

export { PACK_PATH, type PackEndpoint, resolvePackEndpoint } from "./packUrl";

export interface ExtensionInfo {
  /** Name of the workbench app (shown in the README and options page). */
  appName: string;
  /** Knowledge-pack formatVersion the extension accepts. */
  formatVersion: number;
  /** Pack URL prefilled on the options page; the access key is never embedded. */
  packUrl?: string;
}

export interface ExtensionEntry {
  path: string;
  content: string;
}

/** Fallback host permission when the app address is unknown at download time. */
const DEFAULT_HOST_PERMISSION = "https://*.raw.icp0.io/*";

/** Chrome match patterns do not take ports, so only scheme and hostname are kept. */
function hostPermission(packUrl: string | undefined): string {
  if (!packUrl) return DEFAULT_HOST_PERMISSION;
  try {
    const u = new URL(packUrl);
    return `${u.protocol}//${u.hostname}/*`;
  } catch {
    return DEFAULT_HOST_PERMISSION;
  }
}

function fill(template: string, info: ExtensionInfo): string {
  return template
    .split("__APP_NAME__")
    .join(info.appName)
    .split("__PACK_FORMAT__")
    .join(String(info.formatVersion))
    .split("__DEFAULT_PACK_URL__")
    .join(info.packUrl ?? "")
    .split("__APP_HOST_PERMISSION__")
    .join(hostPermission(info.packUrl));
}

/** All files of the Chrome extension bundle, ready to be zipped. */
export function buildExtensionEntries(info: ExtensionInfo): ExtensionEntry[] {
  return [
    { path: "manifest.json", content: fill(manifestJson, info) },
    { path: "background.js", content: fill(backgroundScript, info) },
    { path: "content.js", content: fill(contentScript, info) },
    { path: "content.css", content: contentStyle },
    { path: "options.html", content: fill(optionsHtml, info) },
    { path: "options.js", content: fill(optionsScript, info) },
    { path: "README-安装说明.txt", content: fill(readme, info) },
  ];
}
