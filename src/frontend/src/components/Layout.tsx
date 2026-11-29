import { BrandMark } from "@/components/SignInScreen";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { useCurrentRole } from "@/hooks/useAccess";
import {
  PIPELINE_STAGE_LABEL,
  useAutoPipeline,
  usePipelineDriverState,
  usePipelineKick,
} from "@/hooks/usePipeline";
import { useRunReadReport } from "@/hooks/useReadStandard";
import { useSignOut } from "@/hooks/useSignOut";
import {
  BACKEND_UNAVAILABLE_MESSAGE,
  backendErrorMessage,
  isBackendUnavailableError,
} from "@/lib/backendError";
import {
  APP_ROLE_HINT,
  APP_ROLE_LABEL,
  APP_SHORT_NAME,
  APP_SUBTITLE,
  FOOTER_NOTICE,
  NAV_ITEMS,
} from "@/lib/labels";
import type { NavItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCheck,
  ClipboardCheck,
  Download,
  FileCheck2,
  GitCompareArrows,
  LayoutDashboard,
  Library,
  Lightbulb,
  Loader2,
  LogOut,
  type LucideIcon,
  Menu,
  MessagesSquare,
  PackageOpen,
  RefreshCw,
  Route,
  ScrollText,
  Upload,
  UserCheck,
} from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

const APPROVALS_NAV: NavItem = {
  path: "/approvals",
  label: "回复审批",
  description: "一键或批量审批自动生成的回复选项",
};

const READ_STANDARD_NAV: NavItem = {
  path: "/read-standard",
  label: "读取格式标准",
  description: "上传文件的读取格式标准与按标准检查的报告(只读)",
};

/** Sidebar items: 读取格式标准 after 上传, 回复审批 right after 处理方案中心. */
const SHELL_NAV_ITEMS: NavItem[] = NAV_ITEMS.flatMap((item) => {
  if (item.path === "/plans") return [item, APPROVALS_NAV];
  if (item.path === "/upload") return [item, READ_STANDARD_NAV];
  return [item];
});

/** True while any cached query failed because the backend is frozen, out of cycles or unreachable. */
function useBackendUnavailable(): boolean {
  const queryClient = useQueryClient();
  const cache = queryClient.getQueryCache();
  return useSyncExternalStore(
    (listener) => cache.subscribe(listener),
    () =>
      cache
        .getAll()
        .some(
          (query) =>
            query.state.status === "error" &&
            isBackendUnavailableError(query.state.error),
        ),
    () => false,
  );
}

function OfflineNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      data-ocid="layout.offline.error_state"
      className="notice-offline flex flex-wrap items-center gap-2 rounded-md px-3 py-2 text-sm"
    >
      <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 font-medium">
        {BACKEND_UNAVAILABLE_MESSAGE}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-ocid="layout.offline.retry_button"
        onClick={onRetry}
      >
        <RefreshCw aria-hidden="true" />
        刷新页面
      </Button>
    </div>
  );
}

function navItemFor(pathname: string): NavItem {
  const match = SHELL_NAV_ITEMS.find((item) =>
    item.path === "/" ? pathname === "/" : pathname.startsWith(item.path),
  );
  return match ?? SHELL_NAV_ITEMS[0];
}

const NAV_ICONS: Record<string, LucideIcon> = {
  "/": LayoutDashboard,
  "/upload": Upload,
  "/read-standard": FileCheck2,
  "/cases": Library,
  "/rules": ScrollText,
  "/plans": Lightbulb,
  "/approvals": CheckCheck,
  "/exceptions": GitCompareArrows,
  "/shadow": MessagesSquare,
  "/eval": ClipboardCheck,
  "/export": PackageOpen,
  "/project-plan": Route,
  "/manual": BookOpenCheck,
  "/access": UserCheck,
};

function SidebarNav({
  isAdmin,
  onNavigate,
}: {
  isAdmin: boolean;
  onNavigate?: () => void;
}) {
  const items = SHELL_NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-3 border-b border-sidebar-border px-4 py-4">
        <BrandMark />
        <div className="min-w-0 leading-tight">
          <p className="font-display text-base font-semibold">
            {APP_SHORT_NAME}
          </p>
          <p className="truncate text-xs text-sidebar-foreground/70">
            {APP_SUBTITLE}
          </p>
        </div>
      </div>
      <nav
        aria-label="主导航"
        className="scrollbar-thin flex-1 overflow-y-auto px-2 py-3"
      >
        <ul className="space-y-0.5">
          {items.map((item) => {
            const Icon = NAV_ICONS[item.path] ?? LayoutDashboard;
            return (
              <li key={item.path}>
                <Link
                  to={item.path}
                  activeOptions={{ exact: item.path === "/" }}
                  onClick={onNavigate}
                  data-ocid={`nav.link.${item.path === "/" ? "overview" : item.path.slice(1)}`}
                  className="transition-smooth flex min-h-10 items-center gap-2.5 rounded-md border-l-[3px] border-transparent px-3 py-2 text-sm text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sidebar-ring"
                  activeProps={{
                    className:
                      "border-sidebar-primary bg-sidebar-accent font-medium text-sidebar-accent-foreground",
                    "aria-current": "page",
                  }}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <p className="border-t border-sidebar-border px-4 py-3 text-xs text-sidebar-foreground/60">
        {FOOTER_NOTICE}
      </p>
    </div>
  );
}

/** Header status of the automatic pipeline: running stage, or a paused state with a resume button. */
function PipelineIndicator() {
  const driver = usePipelineDriverState();
  const kick = usePipelineKick();
  const stage = driver.stage ? PIPELINE_STAGE_LABEL[driver.stage] : "准备中";

  if (driver.phase === "running") {
    return (
      <output
        data-ocid="layout.pipeline.loading_state"
        title={`已完成 ${driver.steps} 步`}
        className="hidden shrink-0 items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground lg:flex"
      >
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
        自动处理中 · {stage}
      </output>
    );
  }
  if (driver.phase === "elsewhere") {
    return (
      <output
        data-ocid="layout.pipeline.elsewhere_state"
        className="hidden shrink-0 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground lg:block"
      >
        另一个窗口正在自动处理
      </output>
    );
  }
  if (driver.phase === "paused") {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        title={
          driver.error ? backendErrorMessage(driver.error) : "自动处理已暂停"
        }
        data-ocid="layout.pipeline.retry_button"
        className="shrink-0 border-destructive/40 text-destructive hover:bg-destructive/10"
        onClick={() => {
          void kick("retry");
        }}
      >
        <AlertTriangle aria-hidden="true" />
        <span className="hidden sm:inline">处理暂停 · 继续</span>
        <span className="sr-only sm:hidden">自动处理已暂停,点击继续</span>
      </Button>
    );
  }
  return null;
}

export default function Layout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const current = navItemFor(pathname);
  const { role, isAdmin, isBackendUnavailable } = useCurrentRole();
  const signOut = useSignOut();
  const kickPipeline = usePipelineKick();
  useAutoPipeline();
  useRunReadReport(true);
  const pipelineDriver = usePipelineDriverState();
  const queriesUnavailable = useBackendUnavailable();
  const offline =
    isBackendUnavailable ||
    queriesUnavailable ||
    isBackendUnavailableError(pipelineDriver.error);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const year = new Date().getFullYear();
  const host = encodeURIComponent(window.location.hostname);

  return (
    <div className="flex min-h-dvh bg-background">
      <aside
        data-ocid="layout.sidebar"
        className="sticky top-0 hidden h-dvh w-60 shrink-0 border-r border-sidebar-border md:block"
      >
        <SidebarNav isAdmin={isAdmin} />
      </aside>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          side="left"
          data-ocid="layout.drawer"
          className="w-64 gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground [&>button]:text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">主导航</SheetTitle>
          <SheetDescription className="sr-only">
            选择要进入的页面
          </SheetDescription>
          <SidebarNav
            isAdmin={isAdmin}
            onNavigate={() => setDrawerOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          data-ocid="layout.header"
          className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b bg-card px-3 shadow-subtle md:px-6"
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="打开导航菜单"
            data-ocid="layout.menu_button"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu aria-hidden="true" />
          </Button>
          <div className="min-w-0 flex-1">
            <p className="hidden text-xs text-muted-foreground sm:block">
              {APP_SHORT_NAME} / {current.label}
            </p>
            <p className="truncate font-display text-base font-semibold leading-tight">
              {current.label}
            </p>
          </div>
          <PipelineIndicator />
          <Button
            asChild
            variant="default"
            size="sm"
            className="transition-smooth shrink-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Link
              to="/upload"
              aria-label="手动更新"
              title="手动更新:重新自动处理全部数据,并可上传增量 CSV"
              data-ocid="layout.manual_update_link"
              onClick={() => {
                toast.info("已重新开始自动处理,可继续上传增量 CSV");
                void kickPipeline("restart");
              }}
            >
              <RefreshCw aria-hidden="true" />
              <span className="hidden sm:inline">手动更新</span>
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link to="/export" data-ocid="layout.export_link">
              <Download aria-hidden="true" />
              <span className="hidden sm:inline">导出已有成果</span>
              <span className="sm:hidden">导出</span>
            </Link>
          </Button>
          {role && (
            <Badge
              variant="secondary"
              title={APP_ROLE_HINT[role]}
              data-ocid="layout.role_badge"
              className={cn(
                "shrink-0 rounded-sm px-2 py-1 text-xs",
                role === "admin" && "bg-accent text-accent-foreground",
              )}
            >
              <span className="sr-only">当前角色:</span>
              {APP_ROLE_LABEL[role]}
            </Badge>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="shrink-0"
            aria-label="退出登录"
            data-ocid="layout.signout_button"
            onClick={signOut}
          >
            <LogOut aria-hidden="true" />
            <span className="hidden sm:inline">退出登录</span>
          </Button>
        </header>

        <main
          key={pathname}
          data-ocid="layout.content"
          className="min-w-0 flex-1 animate-fade-up space-y-4 bg-background p-4 md:p-6"
        >
          {offline && (
            <OfflineNotice onRetry={() => window.location.reload()} />
          )}
          <Outlet />
        </main>

        <footer
          data-ocid="layout.footer"
          className="flex flex-col items-center justify-between gap-1 border-t bg-muted/40 px-4 py-3 text-xs text-muted-foreground sm:flex-row md:px-6"
        >
          <span>{FOOTER_NOTICE}</span>
          <span>
            © {year}. Built with love using{" "}
            <a
              href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${host}`}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              caffeine.ai
            </a>
          </span>
        </footer>
      </div>
    </div>
  );
}
