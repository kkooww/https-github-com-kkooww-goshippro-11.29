import { ShieldAlert } from "lucide-react";

/** Red banner for backend privacy flags; flagged cases never enter the searchable layer. */
export function PrivacyAlert({
  flags,
  saved = false,
}: {
  flags: string[];
  saved?: boolean;
}) {
  if (flags.length === 0) return null;
  return (
    <div
      role="alert"
      data-ocid="cases.privacy_alert"
      className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
    >
      <p className="flex items-center gap-1.5 font-semibold">
        <ShieldAlert className="size-4" aria-hidden="true" />
        {saved ? "已保存,但命中隐私标记" : "命中隐私标记"}
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {flags.map((flag) => (
          <li
            key={flag}
            className="rounded-sm border border-destructive/40 bg-destructive px-1.5 py-0.5 text-xs font-medium text-destructive-foreground"
          >
            {flag}
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-xs">
        带隐私标记的案例不能进入可检索层,也不能通过审核。请删除敏感内容后重新保存。
      </p>
    </div>
  );
}
