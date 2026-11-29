/** Shown instead of raw replica errors when the canister is frozen, out of cycles or unreachable. */
export const BACKEND_UNAVAILABLE_MESSAGE =
  "后台服务暂时不可用（可能余额不足），请在 Caffeine 中为应用充值后刷新";

const UNAVAILABLE_PATTERNS: RegExp[] = [
  /IC0207/i, // canister out of cycles / frozen
  /IC0532/i, // insufficient cycles for memory or call
  /IC050[34]/i, // canister trapped while stopped / empty
  /IC0508/i, // canister stopped
  /out of cycles/i,
  /insufficient cycles/i,
  /cycles? (balance|limit)/i,
  /frozen/i,
  /freezing threshold/i,
  /reject[_ ]?code/i,
  /canister .*is stopp(ed|ing)/i,
  /Failed to fetch/i,
  /NetworkError/i,
  /Network request failed/i,
  /Load failed/i,
  /ERR_NETWORK|ERR_CONNECTION|ERR_INTERNET_DISCONNECTED/i,
  /net::/i,
  /503 Service Unavailable|502 Bad Gateway|504 Gateway/i,
];

/** Error raised by guarded backend calls; its message is already the Chinese notice. */
export class BackendUnavailableError extends Error {
  readonly original: unknown;
  constructor(original?: unknown) {
    super(BACKEND_UNAVAILABLE_MESSAGE);
    this.name = "BackendUnavailableError";
    this.original = original;
  }
}

function rawText(error: unknown): string {
  if (error instanceof Error) return `${error.name} ${error.message}`;
  if (typeof error === "string") return error;
  return "";
}

/** True when the error means the backend cannot be reached (frozen, out of cycles, network down). */
export function isBackendUnavailableError(error: unknown): boolean {
  if (error instanceof BackendUnavailableError) return true;
  if (error === null || error === undefined) return false;
  const text = rawText(error);
  if (text === "") return false;
  if (text.includes(BACKEND_UNAVAILABLE_MESSAGE)) return true;
  return UNAVAILABLE_PATTERNS.some((pattern) => pattern.test(text));
}

/** Converts an unavailable-backend error into BackendUnavailableError; returns other errors unchanged. */
export function toBackendError(error: unknown): unknown {
  if (error instanceof BackendUnavailableError) return error;
  return isBackendUnavailableError(error)
    ? new BackendUnavailableError(error)
    : error;
}

/** Runs a backend call and rethrows unavailable-backend failures with the Chinese notice. */
export async function guardBackend<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    throw toBackendError(error);
  }
}

/** User-facing text: the Chinese notice for unavailable backends, otherwise the error message. */
export function backendErrorMessage(
  error: unknown,
  fallback = "发生未知错误,请稍后重试",
): string {
  if (isBackendUnavailableError(error)) return BACKEND_UNAVAILABLE_MESSAGE;
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return fallback;
}
