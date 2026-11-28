import { Panel } from "@/components/PageHeader";
import { Progress } from "@/components/ui/progress";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CheckCircle2 } from "lucide-react";

const TRIAL_CASES = 20;
const TRIAL_CUSTOMERS = 5;
const EVENTS_MIN = 80;
const EVENTS_MAX = 120;

const pct = (value: number, target: number) =>
  Math.min(100, Math.round((value / target) * 100));

function Meter({
  label,
  value,
  target,
  targetText,
  ocid,
}: {
  label: string;
  value: number;
  target: number;
  targetText: string;
  ocid: string;
}) {
  const done = value >= target;
  return (
    <div className="min-w-0 space-y-1" data-ocid={ocid}>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium">{label}</span>
        <span
          className={cn(
            "inline-flex items-center gap-1 tabular-nums",
            done ? "text-success" : "text-muted-foreground",
          )}
        >
          {done && <CheckCircle2 className="size-3.5" aria-hidden="true" />}
          {formatCount(value)} / {targetText}
        </span>
      </div>
      <Progress
        value={pct(value, target)}
        aria-label={`${label}:${value} / ${targetText}`}
        className="h-1.5"
      />
    </div>
  );
}

export function PilotProgress({
  eventCount,
  customerCount,
  total,
}: {
  eventCount: number;
  customerCount: number;
  total: number;
}) {
  const stageOneDone =
    eventCount >= TRIAL_CASES && customerCount >= TRIAL_CUSTOMERS;
  return (
    <Panel
      title="试点进度"
      actions={
        <span className="text-xs text-muted-foreground">
          {stageOneDone
            ? "第一阶段已达标,继续累计事件"
            : "第一阶段:20 个试点案例,覆盖至少 5 个客户"}
        </span>
      }
      bodyClassName="grid gap-4 p-4 md:grid-cols-3"
    >
      <Meter
        ocid="cases.pilot.cases"
        label="试点案例"
        value={eventCount}
        target={TRIAL_CASES}
        targetText={`${TRIAL_CASES} 个`}
      />
      <Meter
        ocid="cases.pilot.customers"
        label="覆盖客户"
        value={customerCount}
        target={TRIAL_CUSTOMERS}
        targetText={`${TRIAL_CUSTOMERS} 个以上`}
      />
      <Meter
        ocid="cases.pilot.events"
        label={`事件总量(约 ${EVENTS_MIN}–${EVENTS_MAX})`}
        value={total}
        target={EVENTS_MIN}
        targetText={`${EVENTS_MIN}–${EVENTS_MAX} 个`}
      />
    </Panel>
  );
}
