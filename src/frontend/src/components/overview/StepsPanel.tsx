import { type PipelineStep, StepState } from "@/backend";
import { StepStateBadge } from "@/components/Badges";
import { Panel } from "@/components/PageHeader";
import { EmptyState } from "@/components/StateViews";
import { STEP_STATE_LABEL } from "@/lib/labels";
import { PauseCircle } from "lucide-react";

const STATES: StepState[] = [
  StepState.notStarted,
  StepState.inProgress,
  StepState.partial,
  StepState.done,
];

export function StepsPanel({ steps }: { steps: PipelineStep[] }) {
  const counts = STATES.map((state) => ({
    state,
    count: steps.filter((s) => s.state === state).length,
  }));
  return (
    <Panel
      title="流水线步骤"
      actions={
        <span className="text-xs text-muted-foreground tabular-nums">
          {counts
            .map((c) => `${STEP_STATE_LABEL[c.state]} ${c.count}`)
            .join(" · ")}
        </span>
      }
    >
      {steps.length === 0 ? (
        <EmptyState
          title="尚无流水线步骤"
          description="上传 CSV 后,各步骤的进展会显示在这里。"
        />
      ) : (
        <ol data-ocid="overview.steps.list" className="divide-y">
          {steps.map((step, index) => (
            <li
              key={step.name}
              data-ocid={`overview.steps.item.${index + 1}`}
              className="flex items-start gap-3 px-4 py-2.5"
            >
              <span className="mt-0.5 w-5 shrink-0 text-right font-mono text-xs text-muted-foreground tabular-nums">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{step.name}</p>
                {step.detail && (
                  <p className="break-words text-xs text-muted-foreground">
                    {step.detail}
                  </p>
                )}
                {step.state === StepState.partial && (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <PauseCircle className="size-3" aria-hidden="true" />
                    因缺失项已停止,补齐后可继续
                  </p>
                )}
              </div>
              <StepStateBadge state={step.state} />
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
