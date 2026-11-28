import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ReactNode } from "react";

export function FormSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="space-y-3 rounded-md border p-3">
      <legend className="px-1 font-display text-sm font-semibold">
        {title}
      </legend>
      {hint && <p className="-mt-1 text-xs text-muted-foreground">{hint}</p>}
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function TextField({
  id,
  label,
  value,
  onChange,
  required,
  placeholder,
  type = "text",
  className,
  ocid,
  min,
  max,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  placeholder?: string;
  type?: "text" | "date" | "number";
  className?: string;
  ocid: string;
  min?: number;
  max?: number;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-xs font-medium">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </label>
      <Input
        id={id}
        type={type}
        value={value}
        min={min}
        max={max}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        data-ocid={ocid}
      />
    </div>
  );
}

export function AreaField({
  id,
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
  ocid,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
  ocid: string;
}) {
  return (
    <div className="sm:col-span-2">
      <label htmlFor={id} className="mb-1 block text-xs font-medium">
        {label}
      </label>
      <Textarea
        id={id}
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        data-ocid={ocid}
      />
    </div>
  );
}
