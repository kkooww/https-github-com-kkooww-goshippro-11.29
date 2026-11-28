import { loadConfig } from "@caffeineai/core-infrastructure";

/** Path the backend canister serves the plugin pack on (inbound HTTP, raw host). */
export const PACK_PATH = "/plugin/pack";

export interface PackEndpoint {
  /** Full URL the plugin downloads the pack from. */
  url: string;
  /** Origin of that URL, used for the manifest host permission. */
  origin: string;
}

/**
 * The pack URL on the backend canister's raw (uncertified) HTTP domain.
 * Locally this is `http://<id>.raw.localhost:<port>`, on the IC `https://<id>.raw.icp0.io`.
 */
export async function resolvePackEndpoint(): Promise<PackEndpoint> {
  const config = await loadConfig();
  const id = config.backend_canister_id;
  if (!id) throw new Error("未能读取后端地址");
  const host = config.backend_host;
  let origin = `https://${id}.raw.icp0.io`;
  if (host?.includes("localhost") || host?.includes("127.0.0.1")) {
    const parsed = new URL(host);
    const port = parsed.port ? `:${parsed.port}` : "";
    origin = `${parsed.protocol}//${id}.raw.localhost${port}`;
  }
  return { url: `${origin}${PACK_PATH}`, origin };
}
