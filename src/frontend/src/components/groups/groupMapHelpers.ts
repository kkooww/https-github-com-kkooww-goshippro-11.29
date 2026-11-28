import type { GroupMapping, GroupMappingRow } from "@/backend";
import { normalizeName } from "@/lib/pluginPack";

export interface ParsedImport {
  rows: GroupMappingRow[];
  invalidLines: number;
  /** Normalized group names that appear more than once in the pasted text. */
  duplicateNames: string[];
  /** Rows whose normalized group name already has a mapping. */
  existingMatches: number;
}

const TAB = /\t/;
const SEPARATOR = /,|\uFF0C/;
const HEADER_GROUP = new Set(["群名", "群名称", "group", "groupname"]);
const HEADER_CUSTOMER = new Set(["客户", "客户名", "customer", "customername"]);

/** Parses lines of `群名,客户` (comma, full-width comma or tab separated). */
export function parseImportText(
  text: string,
  existing: GroupMapping[],
): ParsedImport {
  const existingNames = new Set(
    existing.map((m) => normalizeName(m.groupName)),
  );
  const rows: GroupMappingRow[] = [];
  const counts = new Map<string, number>();
  let invalidLines = 0;
  let existingMatches = 0;
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  lines.forEach((line, index) => {
    const match = TAB.exec(line) ?? SEPARATOR.exec(line);
    if (!match) {
      invalidLines += 1;
      return;
    }
    const groupName = line.slice(0, match.index).trim();
    const customerName = line.slice(match.index + match[0].length).trim();
    if (groupName === "" || customerName === "") {
      invalidLines += 1;
      return;
    }
    if (
      index === 0 &&
      HEADER_GROUP.has(groupName.toLowerCase()) &&
      HEADER_CUSTOMER.has(customerName.toLowerCase())
    ) {
      return;
    }
    const norm = normalizeName(groupName);
    counts.set(norm, (counts.get(norm) ?? 0) + 1);
    if (existingNames.has(norm)) existingMatches += 1;
    rows.push({ groupName, customerName });
  });
  const duplicateNames = [...counts].filter(([, n]) => n > 1).map(([k]) => k);
  return { rows, invalidLines, duplicateNames, existingMatches };
}

/** Distinct customer names from plan scopes (cases, rules, templates) and current mappings. */
export function collectCustomers(
  scopes: string[],
  mappings: GroupMapping[],
): string[] {
  const seen = new Map<string, string>();
  for (const name of [...scopes, ...mappings.map((m) => m.customerName)]) {
    const clean = name.trim();
    if (clean === "") continue;
    const key = normalizeName(clean);
    if (!seen.has(key)) seen.set(key, clean);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));
}

export function findByGroupName(
  mappings: GroupMapping[],
  groupName: string,
  excludeId?: bigint,
): GroupMapping | undefined {
  const norm = normalizeName(groupName);
  if (norm === "") return undefined;
  return mappings.find(
    (m) => m.id !== excludeId && normalizeName(m.groupName) === norm,
  );
}
