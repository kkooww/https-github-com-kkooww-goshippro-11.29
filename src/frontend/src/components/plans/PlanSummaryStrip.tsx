import { formatCount } from "@/lib/format";
import type { PlanSummary } from "@/lib/planCenter";
import { cn } from "@/lib/utils";
import { CheckCircle2, Clock, Layers, UserRoundCog } from "lucide-react";
import type { ComponentType } from "react";

interface Stat {
  id: string;
  label: string;
  value: number;
  hint: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: string;
}

export function PlanSummaryStrip({ summary }: { summary: PlanSummary }) {
  const stats: Stat[] = [
    {
      id: "scenarios",
      label: "场景数",
      value: summary.scenarios,
      hint: "按主题与客户范围归类",
      icon: Layers,
      tone: "bg-secondary text-secondary-foreground",
    },
    {
      id: "standard",
      label: "已批准方案",
      value: summary.standard,
      hint: "规则与模板均已通过,插件可用",
      icon: CheckCircle2,
      tone: "badge-status-approved",
    },
    {
      id: "pending",
      label: "待批准方案",
      value: summary.pending,
      hint: "批准前插件不会使用",
      icon: Clock,
      tone: "badge-status-pending",
    },
    {
      id: "escalate",
      label: "必须转人工",
      value: summary.escalate,
      hint: "不提供回复草稿",
      icon: UserRoundCog,
      tone: "badge-status-escalated",
    },
  ];
  return (
    <ul
      data-ocid="plans.summary.list"
      className="grid grid-cols-2 gap-2 lg:grid-cols-4"
    >
      {stats.map((stat, index) => (
        <li
          key={stat.id}
          data-ocid={`plans.summary.item.${index + 1}`}
          className="flex items-center gap-3 rounded-lg border bg-card p-3 shadow-subtle"
        >
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-md",
              stat.tone,
            )}
          >
            <stat.icon className="size-4" aria-hidden={true} />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{stat.label}</p>
            <p className="font-display text-xl font-semibold leading-tight tabular-nums">
              {formatCount(stat.value)}
            </p>
            <p className="hidden truncate text-xs text-muted-foreground sm:block">
              {stat.hint}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
