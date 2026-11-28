import type { EvidenceRef } from "@/backend";

const SCOPE_PREFIX = "生效范围:";

/** The effective scope is stored as the first line of the description. */
export function splitScope(description: string): {
  scope: string | null;
  body: string;
} {
  const normalized = description.replace(/^生效范围:/, SCOPE_PREFIX);
  const [first, ...rest] = normalized.split("\n");
  if (first.startsWith(SCOPE_PREFIX)) {
    const scope = first.slice(SCOPE_PREFIX.length).trim();
    return { scope: scope || null, body: rest.join("\n").trim() };
  }
  return { scope: null, body: description.trim() };
}

export function joinScope(scope: string, body: string): string {
  const trimmedScope = scope.trim();
  const trimmedBody = body.trim();
  return trimmedScope
    ? `${SCOPE_PREFIX}${trimmedScope}\n${trimmedBody}`
    : trimmedBody;
}

/** One reference per line: `群引用 | 消息ID`. */
export function parseEvidence(text: string): EvidenceRef[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const idx = line.indexOf("|");
      if (idx < 0) return { groupRef: "", messageId: line };
      return {
        groupRef: line.slice(0, idx).trim(),
        messageId: line.slice(idx + 1).trim(),
      };
    });
}
