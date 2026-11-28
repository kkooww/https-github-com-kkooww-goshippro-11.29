import {
  setUploadBusy,
  useRefreshAfterUpload,
  useRunCrossFileSummary,
  withRetry,
} from "@/hooks/useUpload";
import { errorText } from "@/lib/format";
import { useCallback, useState } from "react";

export interface SummaryState {
  phase: "idle" | "running" | "done" | "error";
  round: number;
  groupsTracked: number;
  exceptionsAdded: number;
  error?: string;
}

const MAX_ROUNDS = 300;

/** Runs the cross-file summary repeatedly until the backend reports backfillDone. */
export function useCrossFileSummary() {
  const { mutateAsync: runOnce } = useRunCrossFileSummary();
  const refreshAll = useRefreshAfterUpload();
  const [summary, setSummary] = useState<SummaryState>({
    phase: "idle",
    round: 0,
    groupsTracked: 0,
    exceptionsAdded: 0,
  });

  const runSummary = useCallback(async (): Promise<boolean> => {
    setUploadBusy(true);
    let exceptionsAdded = 0;
    let groupsTracked = 0;
    try {
      for (let round = 1; round <= MAX_ROUNDS; round++) {
        setSummary({ phase: "running", round, groupsTracked, exceptionsAdded });
        const result = await withRetry(() => runOnce());
        groupsTracked = Number(result.groupsTracked);
        exceptionsAdded += Number(result.exceptionsAdded);
        if (result.backfillDone) {
          setSummary({ phase: "done", round, groupsTracked, exceptionsAdded });
          return true;
        }
      }
      setSummary({
        phase: "error",
        round: MAX_ROUNDS,
        groupsTracked,
        exceptionsAdded,
        error: "汇总轮数过多仍未完成,请稍后再点击「运行群组汇总」继续",
      });
      return false;
    } catch (error) {
      setSummary((prev) => ({
        ...prev,
        phase: "error",
        error: `汇总失败(已自动重试):${errorText(error)}`,
      }));
      return false;
    } finally {
      setUploadBusy(false);
    }
  }, [runOnce]);

  const runSummaryAndRefresh = useCallback(async () => {
    await runSummary();
    refreshAll();
  }, [refreshAll, runSummary]);

  return { summary, runSummary, runSummaryAndRefresh };
}
