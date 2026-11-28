import { ExceptionKind } from "@/backend";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EXCEPTION_KIND_LABEL } from "@/lib/labels";

export type KindFilter = "all" | ExceptionKind;
export type BlockingFilter = "all" | "blocking" | "nonBlocking";
export type HandledFilter = "all" | "open" | "handled";

export interface ExceptionFilterState {
  kind: KindFilter;
  blocking: BlockingFilter;
  handled: HandledFilter;
}

function FilterSelect<T extends string>({
  label,
  value,
  onChange,
  options,
  ocid,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: Array<[T, string]>;
  ocid: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <Select value={value} onValueChange={(v) => onChange(v as T)}>
        <SelectTrigger
          size="sm"
          className="h-8 min-w-28 text-xs"
          aria-label={label}
          data-ocid={ocid}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([optionValue, optionLabel]) => (
            <SelectItem key={optionValue} value={optionValue}>
              {optionLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function ExceptionFilters({
  value,
  onChange,
}: {
  value: ExceptionFilterState;
  onChange: (next: ExceptionFilterState) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <FilterSelect<KindFilter>
        label="类型"
        ocid="exceptions.kind_select"
        value={value.kind}
        onChange={(kind) => onChange({ ...value, kind })}
        options={[
          ["all", "全部"],
          [
            ExceptionKind.conflict,
            EXCEPTION_KIND_LABEL[ExceptionKind.conflict],
          ],
          [ExceptionKind.missing, EXCEPTION_KIND_LABEL[ExceptionKind.missing]],
        ]}
      />
      <FilterSelect<BlockingFilter>
        label="阻断"
        ocid="exceptions.blocking_select"
        value={value.blocking}
        onChange={(blocking) => onChange({ ...value, blocking })}
        options={[
          ["all", "全部"],
          ["blocking", "仅阻断"],
          ["nonBlocking", "非阻断"],
        ]}
      />
      <FilterSelect<HandledFilter>
        label="处理状态"
        ocid="exceptions.handled_select"
        value={value.handled}
        onChange={(handled) => onChange({ ...value, handled })}
        options={[
          ["all", "全部"],
          ["open", "未处理"],
          ["handled", "已处理"],
        ]}
      />
    </div>
  );
}
