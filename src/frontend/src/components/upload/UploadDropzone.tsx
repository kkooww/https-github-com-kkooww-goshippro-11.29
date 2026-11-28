import { cn } from "@/lib/utils";
import { UploadCloud } from "lucide-react";
import { type DragEvent, useRef, useState } from "react";
import { EXPECTED_FILE_COUNT } from "./tab-signatures";

/** Multi-file drop zone for the CSV exports; files are only read, never changed. */
export function UploadDropzone({
  disabled,
  onFiles,
}: {
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const accept = (list: FileList | null) => {
    if (!list || disabled) return;
    const files = Array.from(list).filter((file) =>
      file.name.toLowerCase().endsWith(".csv"),
    );
    if (files.length > 0) onFiles(files);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    accept(event.dataTransfer.files);
  };

  return (
    <div
      data-ocid="upload.dropzone"
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 py-6 text-center transition-colors",
        dragging ? "border-primary bg-accent" : "border-border bg-muted/40",
        disabled && "opacity-60",
      )}
    >
      <UploadCloud
        className="size-6 text-muted-foreground"
        aria-hidden="true"
      />
      <p className="text-sm font-medium">
        将 {EXPECTED_FILE_COUNT} 份 CSV 导出文件拖到此处,可一次选择多个
      </p>
      <p className="text-xs text-muted-foreground">
        按表头文字自动识别页签,原文件只读,不会被修改。
      </p>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-label="选择 CSV 文件"
        data-ocid="upload.input"
        onChange={(event) => {
          accept(event.target.files);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={disabled}
        data-ocid="upload.upload_button"
        onClick={() => inputRef.current?.click()}
        className="inline-flex h-8 items-center rounded-md border bg-card px-3 text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none"
      >
        选择文件
      </button>
    </div>
  );
}
