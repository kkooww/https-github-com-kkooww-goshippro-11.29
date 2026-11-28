import type { GroupMapping, GroupMappingImportResult } from "@/backend";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useImportGroupMappings } from "@/hooks/usePluginData";
import { formatCount } from "@/lib/format";
import { CheckCircle2, Upload } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { parseImportText } from "./groupMapHelpers";

/** Batch paste import: one `群名,客户` (or tab separated) pair per line. */
export function ImportPanel({ mappings }: { mappings: GroupMapping[] }) {
  const uid = useId();
  const [text, setText] = useState("");
  const [result, setResult] = useState<GroupMappingImportResult | null>(null);
  const importer = useImportGroupMappings();
  const parsed = useMemo(
    () => parseImportText(text, mappings),
    [text, mappings],
  );
  const hasText = text.trim() !== "";

  function submit() {
    if (parsed.rows.length === 0) return;
    const pasted = text;
    setResult(null);
    setText("");
    importer.mutate(parsed.rows, {
      onSuccess: (r) => setResult(r),
      onError: () => setText((cur) => (cur === "" ? pasted : cur)),
    });
  }

  return (
    <div className="space-y-3" data-ocid="groupmap.import_panel">
      <div className="space-y-1.5">
        <Label htmlFor={`${uid}-paste`}>批量粘贴</Label>
        <Textarea
          id={`${uid}-paste`}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setResult(null);
          }}
          rows={6}
          placeholder={"每行一条:群名,客户\n也支持制表符分隔(可直接从表格复制)"}
          className="font-mono text-xs"
          data-ocid="groupmap.import_textarea"
        />
      </div>
      {hasText && (
        <div
          className="rounded-md border bg-muted/40 p-2.5 text-sm"
          data-ocid="groupmap.import_preview"
        >
          <p>
            预览:可导入{" "}
            <span className="font-semibold tabular-nums">
              {formatCount(parsed.rows.length)}
            </span>{" "}
            条
            {parsed.invalidLines > 0 && (
              <span className="text-destructive">
                ,{formatCount(parsed.invalidLines)} 行格式不对将被忽略
              </span>
            )}
          </p>
          {parsed.existingMatches > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              其中 {formatCount(parsed.existingMatches)}{" "}
              条的群名已存在,将更新其客户或被跳过。
            </p>
          )}
          {parsed.duplicateNames.length > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              粘贴内容里有 {formatCount(parsed.duplicateNames.length)}{" "}
              个群名重复出现,一个群名只能对应一个客户。
            </p>
          )}
        </div>
      )}
      {result && (
        <output
          data-ocid="groupmap.import_success_state"
          className="flex gap-2 rounded-md border border-success/40 bg-success/10 p-2.5 text-sm"
        >
          <CheckCircle2
            className="mt-0.5 size-4 shrink-0 text-success"
            aria-hidden="true"
          />
          <p>
            导入完成:新增 {formatCount(result.added)} 条,更新{" "}
            {formatCount(result.updated)} 条,跳过 {formatCount(result.skipped)}{" "}
            条。
          </p>
        </output>
      )}
      <div className="flex justify-end">
        <Button
          type="button"
          onClick={submit}
          disabled={parsed.rows.length === 0 || importer.isPending}
          data-ocid="groupmap.import_submit_button"
        >
          <Upload className="size-4" aria-hidden="true" />
          {importer.isPending
            ? "导入中…"
            : `导入 ${formatCount(parsed.rows.length)} 条`}
        </Button>
      </div>
    </div>
  );
}
