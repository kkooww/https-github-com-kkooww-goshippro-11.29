import { Button } from "@/components/ui/button";
import {
  APP_NAME,
  APP_SHORT_NAME,
  APP_SUBTITLE,
  FOOTER_NOTICE,
} from "@/lib/labels";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import {
  EyeOff,
  FileSearch,
  Loader2,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import type { ReactNode } from "react";

export function BrandMark({ className }: { className?: string }) {
  return (
    <div
      className={
        className ??
        "flex size-9 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground"
      }
    >
      <ShieldCheck className="size-5" aria-hidden="true" />
    </div>
  );
}

const POINTS = [
  { icon: FileSearch, text: "CSV 只读解析,不改动原始表格" },
  { icon: EyeOff, text: "检索层仅保存脱敏内容" },
  { icon: LockKeyhole, text: "回复草稿只记录与复制,不外发" },
];

/** Shared two-zone frame for sign-in and approval-waiting screens. */
export function AuthFrame({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      <aside className="flex flex-col justify-between gap-8 bg-sidebar px-6 py-8 text-sidebar-foreground md:w-[22rem] md:px-8 md:py-10">
        <div className="flex items-center gap-3">
          <BrandMark />
          <div className="leading-tight">
            <p className="font-display text-base font-semibold">
              {APP_SHORT_NAME}
            </p>
            <p className="text-xs text-sidebar-foreground/70">{APP_SUBTITLE}</p>
          </div>
        </div>
        <ul className="hidden space-y-3 text-sm md:block">
          {POINTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-2.5">
              <Icon
                className="mt-0.5 size-4 shrink-0 text-sidebar-primary"
                aria-hidden="true"
              />
              <span className="text-sidebar-foreground/85">{text}</span>
            </li>
          ))}
        </ul>
        <p className="hidden text-xs text-sidebar-foreground/60 md:block">
          {FOOTER_NOTICE}
        </p>
      </aside>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <section
          data-ocid="auth.panel"
          className="w-full max-w-md animate-fade-up rounded-lg border bg-card p-6 shadow-elevated"
        >
          <h1 className="font-display text-xl font-semibold">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
          <div className="mt-6">{children}</div>
        </section>
      </main>
    </div>
  );
}

/** Chinese sign-in gate fallback, backed by the template's Internet Identity login. */
export default function SignInScreen() {
  const { login, isInitializing, isLoggingIn, isLoginError } =
    useInternetIdentity();
  const busy = isInitializing || isLoggingIn;
  return (
    <AuthFrame
      title={`登录 ${APP_NAME}`}
      description="使用 Internet Identity 登录。首次登录的用户需经管理员批准后才能进入工作台。"
    >
      <Button
        type="button"
        size="lg"
        className="w-full"
        data-ocid="auth.login_button"
        disabled={busy}
        onClick={() => login()}
      >
        {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
        {isInitializing
          ? "正在准备登录…"
          : isLoggingIn
            ? "正在登录…"
            : "使用 Internet Identity 登录"}
      </Button>
      {isLoginError && (
        <p
          role="alert"
          data-ocid="auth.error_state"
          className="mt-3 text-sm text-destructive"
        >
          登录未完成,请重试。
        </p>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        两种角色:管理员(审批用户、查看受限证据层)与审核员(审核案例、规则与模板)。
      </p>
    </AuthFrame>
  );
}
