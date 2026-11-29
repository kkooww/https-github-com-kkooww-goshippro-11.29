import { ConformanceLevel } from "@/backend";
import { cn } from "@/lib/utils";

const CLASS_BY_LEVEL: Record<ConformanceLevel, string> = {
  [ConformanceLevel.conformant]: "badge-conform-full",
  [ConformanceLevel.partial]: "badge-conform-partial",
  [ConformanceLevel.nonConformant]: "badge-conform-none",
};

const LABEL_BY_LEVEL: Record<ConformanceLevel, string> = {
  [ConformanceLevel.conformant]: "符合",
  [ConformanceLevel.partial]: "部分符合",
  [ConformanceLevel.nonConformant]: "不符合",
};

/** Pill for one of the three conformance levels. */
export function ConformanceBadge({
  level,
  label,
  className,
}: {
  level: ConformanceLevel;
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium",
        CLASS_BY_LEVEL[level],
        className,
      )}
    >
      {label || LABEL_BY_LEVEL[level]}
    </span>
  );
}
