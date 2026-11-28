import type { EvidenceRef } from "@/backend";
import { COMMON_LABEL } from "@/lib/labels";

/** One side of a conflict: statement text plus its evidence references. */
export function EvidenceSide({
  statement,
  evidence,
}: {
  statement?: string;
  evidence: EvidenceRef[];
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="whitespace-pre-wrap break-words">
        {statement?.trim() ? (
          statement
        ) : (
          <span className="text-muted-foreground">{COMMON_LABEL.noValue}</span>
        )}
      </p>
      {evidence.length > 0 ? (
        <ul className="space-y-0.5">
          {evidence.map((ref) => (
            <li
              key={`${ref.groupRef}|${ref.messageId}`}
              className="break-all rounded-sm bg-muted px-1.5 py-0.5 font-mono text-[11px] leading-snug text-muted-foreground"
            >
              {ref.groupRef ? `${ref.groupRef} · ` : ""}
              {ref.messageId}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">无证据引用</p>
      )}
    </div>
  );
}
