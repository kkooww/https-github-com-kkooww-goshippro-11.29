import type { Deliverable } from "@/backend";

/** Page that holds the work behind a deliverable, matched on its Chinese name. */
const LINK_RULES: Array<{ keywords: string[]; path: string }> = [
  { keywords: ["字典", "覆盖"], path: "/upload" },
  { keywords: ["案例"], path: "/cases" },
  { keywords: ["规则", "模板"], path: "/rules" },
  { keywords: ["冲突", "升级"], path: "/exceptions" },
  { keywords: ["评分", "版本", "评测"], path: "/eval" },
];

export function deliverablePath(item: Deliverable): string {
  const hit = LINK_RULES.find((rule) =>
    rule.keywords.some((word) => item.name.includes(word)),
  );
  return hit?.path ?? "/export";
}

export function deliverablePct(item: Deliverable): number {
  return Math.max(0, Math.min(100, Number(item.progressPct)));
}

/** A deliverable can be exported as soon as it holds any content (partial results count). */
export function isExportable(item: Deliverable): boolean {
  return deliverablePct(item) > 0;
}
