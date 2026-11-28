import type {
  Case,
  ChatMessage,
  DeidMessage,
  EvalCase,
  ExceptionItem,
  RawRow,
  Rule,
  ShadowRecord,
  Template,
  backendInterface,
} from "@/backend";
import type { PageOf, PageParams } from "@/lib/types";
import { useBackendMutation } from "./useBackend";

/** One page fetch per call so a page can loop `nextOffset` and build a download. */
function useExportPage<T, V extends PageParams = PageParams>(
  fetcher: (actor: backendInterface, vars: V) => Promise<PageOf<T>>,
) {
  return useBackendMutation<V, PageOf<T>>(fetcher);
}

export function useExportCases() {
  return useExportPage<Case>((a, v) =>
    a.exportCases(BigInt(v.offset), BigInt(v.limit)),
  );
}

export function useExportRules() {
  return useExportPage<Rule>((a, v) =>
    a.exportRules(BigInt(v.offset), BigInt(v.limit)),
  );
}

export function useExportTemplates() {
  return useExportPage<Template>((a, v) =>
    a.exportTemplates(BigInt(v.offset), BigInt(v.limit)),
  );
}

export function useExportExceptions() {
  return useExportPage<ExceptionItem>((a, v) =>
    a.exportExceptions(BigInt(v.offset), BigInt(v.limit)),
  );
}

/** Masked shadow records: available to every approved user. */
export function useExportDeidShadowRecords() {
  return useExportPage<ShadowRecord>((a, v) =>
    a.exportDeidShadowRecords(BigInt(v.offset), BigInt(v.limit)),
  );
}

/** Masked evaluation cases: available to every approved user. */
export function useExportDeidEvalCases() {
  return useExportPage<EvalCase>((a, v) =>
    a.exportDeidEvalCases(BigInt(v.offset), BigInt(v.limit)),
  );
}

/** De-identified messages: available to every approved user. */
export function useExportDeidMessages() {
  return useExportPage<DeidMessage>((a, v) =>
    a.exportDeidMessages(BigInt(v.offset), BigInt(v.limit)),
  );
}

/** Restricted evidence layer: administrator only. */
export function useExportRawMessages() {
  return useExportPage<ChatMessage>((a, v) =>
    a.exportRawMessages(BigInt(v.offset), BigInt(v.limit)),
  );
}

/** Restricted evidence layer: administrator only. `tab` null exports all tabs. */
export function useExportRawRows() {
  return useExportPage<RawRow, PageParams & { tab: string | null }>((a, v) =>
    a.exportRawRows(v.tab, BigInt(v.offset), BigInt(v.limit)),
  );
}
