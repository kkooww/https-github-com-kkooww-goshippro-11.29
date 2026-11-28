import type { FeedbackInput } from "@/backend";
import { Panel } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useImportFeedbackRecords } from "@/hooks/usePluginData";
import { maskSensitive } from "@/lib/planCenter";
import { type PluginLogRecord, parsePluginLog } from "@/lib/pluginTypes";
import { FileUp } from "lucide-react";
import { useRef, useState } from "react";

interface Preview {
  fileName: string;
  inputs: FeedbackInput[];
  maskedCount: number;
}

function toInput(record: PluginLogRecord): {
  input: FeedbackInput;
  masked: boolean;
} {
  const groupName = maskSensitive(record.groupName);
  const topic = maskSensitive(record.topic);
  const suggestionText = maskSensitive(record.suggestionText);
  const finalText = maskSensitive(record.finalText);
  const masked =
    groupName !== record.groupName ||
    topic !== record.topic ||
    suggestionText !== record.suggestionText ||
    finalText !== record.finalText;
  return {
    masked,
    input: {
      id: record.id,
      occurredAt: BigInt(new Date(record.occurredAt).getTime()) * 1_000_000n,
      groupName,
      scenarioId: record.scenarioId,
      topic,
      suggestionId: record.suggestionId,
      suggestionText,
      finalText,
    },
  };
}

export function FeedbackImportPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const importer = useImportFeedbackRecords();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    added: bigint;
    skipped: bigint;
  } | null>(null);

  const reset = () => {
    if (inputRef.current) inputRef.current.value = "";
    setPreview(null);
  };

  const onFile = async (file: File | undefined) => {
    setResult(null);
    setPreview(null);
    setFileError(null);
    if (!file) return;
    let text: string;
    try {
      text = await file.text();
    } catch {
      setFileError("无法读取该文件,请重新选择。");
      return;
    }
    const parsed = parsePluginLog(text);
    if (!parsed.ok) {
      setFileError(parsed.error);
      return;
    }
    if (parsed.records.length === 0) {
      setFileError("记录文件中没有任何记录。");
      return;
    }
    const converted = parsed.records.map(toInput);
    setPreview({
      fileName: file.name,
      inputs: converted.map((c) => c.input),
      maskedCount: converted.filter((c) => c.masked).length,
    });
  };

  const doImport = () => {
    if (!preview) return;
    importer.mutate(preview.inputs, {
      onSuccess: (res) => {
        setResult(res);
        reset();
      },
    });
  };

  return (
    <Panel title="导入插件记录文件" bodyClassName="space-y-3 p-4">
      <p className="text-sm text-muted-foreground">
        选择插件导出的记录文件。文件只在本页读取,导入前会自动隐藏号码、金额等敏感内容。
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          id="feedback-log-file"
          data-ocid="feedback.upload_button"
          onChange={(event) => {
            void onFile(event.target.files?.[0]);
          }}
        />
        <Button type="button" variant="outline" asChild>
          <label htmlFor="feedback-log-file" className="cursor-pointer">
            <FileUp className="size-4" aria-hidden="true" />
            选择记录文件
          </label>
        </Button>
        {preview && (
          <span className="min-w-0 break-all text-sm text-muted-foreground">
            {preview.fileName}
          </span>
        )}
      </div>

      {fileError && (
        <p
          role="alert"
          data-ocid="feedback.file_error_state"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {fileError}
        </p>
      )}

      {preview && (
        <div
          data-ocid="feedback.import_preview.panel"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/40 px-3 py-2.5"
        >
          <p className="text-sm">
            共 <strong className="tabular-nums">{preview.inputs.length}</strong>{" "}
            条记录待导入
            {preview.maskedCount > 0 && (
              <span className="text-muted-foreground">
                (其中 {preview.maskedCount} 条已隐藏敏感内容)
              </span>
            )}
            。已导入过的记录会被跳过。
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-ocid="feedback.import_cancel_button"
              onClick={reset}
              disabled={importer.isPending}
            >
              取消
            </Button>
            <Button
              type="button"
              size="sm"
              data-ocid="feedback.import_button"
              onClick={doImport}
              disabled={importer.isPending}
            >
              {importer.isPending ? "导入中…" : "确认导入"}
            </Button>
          </div>
        </div>
      )}

      {result && (
        <output
          data-ocid="feedback.import_success_state"
          className="block rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm"
        >
          导入完成:新增{" "}
          <strong className="tabular-nums">{String(result.added)}</strong>{" "}
          条,跳过{" "}
          <strong className="tabular-nums">{String(result.skipped)}</strong>{" "}
          条(已存在)。
        </output>
      )}
    </Panel>
  );
}
