import { Panel } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useUploadedTabs } from "@/hooks/useUpload";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, RefreshCw } from "lucide-react";
import { useState } from "react";

interface GuideStep {
  text: string;
  detail: string;
  to?: "/upload" | "/rules" | "/plans" | "/plugin";
  linkLabel?: string;
  extraTo?: "/plans";
  extraLabel?: string;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    text: "登录应用",
    detail: "用浏览器打开本应用的访问链接,用 Internet Identity 登录。",
  },
  {
    text: "点击「手动更新」上传 CSV",
    detail: "把导出的增量 CSV 拖入上传页,确认后上传。",
    to: "/upload",
    linkLabel: "去上传 CSV",
  },
  {
    text: "应用自动整合入库并生成案例",
    detail:
      "上传完成后,应用在内部完成去重、脱敏、入库与案例生成,无需额外操作。",
  },
  {
    text: "在规则与模板或处理方案中心审批",
    detail: "只有已批准的内容才会进入插件知识包。",
    to: "/rules",
    linkLabel: "去审批规则",
    extraTo: "/plans",
    extraLabel: "去审批方案",
  },
  {
    text: "导出插件知识包",
    detail: "审批完成后,一键导出已批准方案、群名对应表与转人工清单。",
    to: "/plugin",
    linkLabel: "去导出知识包",
  },
  {
    text: "在本地 Chrome 中加载插件",
    detail: "按插件页的安装说明加载,即可在 WhatsApp 网页版看到回复建议。",
    to: "/plugin",
    linkLabel: "去加载插件",
  },
];

export function GettingStartedGuide() {
  const tabs = useUploadedTabs();
  const [override, setOverride] = useState<boolean | null>(null);
  const noData = tabs.isSuccess ? tabs.data.length === 0 : tabs.isError;
  const open = override ?? noData;

  return (
    <Collapsible open={open} onOpenChange={setOverride}>
      <Panel className="overflow-hidden">
        <CollapsibleTrigger
          data-ocid="overview.guide.toggle"
          className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <span className="min-w-0">
            <span className="block font-display text-base font-semibold">
              如何打开并开始使用
            </span>
            <span className="block text-xs text-muted-foreground">
              {open ? "点击收起" : "点击展开使用指南"}
            </span>
          </span>
          <ChevronDown
            className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div
            data-ocid="overview.guide.panel"
            className="space-y-4 border-t px-4 py-4"
          >
            <p className="rounded-md bg-muted px-3 py-2 text-sm leading-relaxed">
              无需自建网站:直接在浏览器中打开本应用的访问链接,用 Internet
              Identity 登录即可使用;尚未获批的成员请等待管理员批准。
            </p>
            <ol data-ocid="overview.guide.list" className="space-y-2">
              {GUIDE_STEPS.map((step, index) => (
                <li
                  key={step.text}
                  data-ocid={`overview.guide.item.${index + 1}`}
                  className="flex items-start gap-3 rounded-md border px-3 py-2.5"
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-xs text-primary-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{step.text}</p>
                    <p className="text-xs text-muted-foreground">
                      {step.detail}
                    </p>
                    {step.to && (
                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                        <Link
                          to={step.to}
                          data-ocid={`overview.guide.link.${index + 1}`}
                          className="group inline-flex min-h-6 items-center gap-1 text-xs font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          {step.linkLabel}
                          <ArrowRight
                            className="size-3 transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </Link>
                        {step.extraTo && (
                          <Link
                            to={step.extraTo}
                            data-ocid={`overview.guide.extra_link.${index + 1}`}
                            className="group inline-flex min-h-6 items-center gap-1 text-xs font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                          >
                            {step.extraLabel}
                            <ArrowRight
                              className="size-3 transition-transform group-hover:translate-x-0.5"
                              aria-hidden="true"
                            />
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            <p
              data-ocid="overview.guide.division"
              className="border-l-2 border-primary pl-3 text-sm leading-relaxed"
            >
              <span className="font-medium">分工:</span>
              数据库整合、审批和导出都在本应用内完成;插件只读取已批准的知识包并输出回复建议。
            </p>
          </div>
        </CollapsibleContent>
      </Panel>
    </Collapsible>
  );
}

export function ManualUpdateBanner() {
  return (
    <div
      data-ocid="overview.manual_update.panel"
      className="flex flex-col gap-3 rounded-lg border bg-card px-4 py-3 shadow-subtle sm:flex-row sm:items-center"
    >
      <Button
        asChild
        size="lg"
        className="min-h-11 w-full gap-2 transition-all hover:-translate-y-px hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-0 sm:w-auto"
      >
        <Link to="/upload" data-ocid="overview.manual_update.primary_button">
          <RefreshCw className="size-4" aria-hidden="true" />
          手动更新
        </Link>
      </Button>
      <p className="min-w-0 text-sm text-muted-foreground">
        每日更新 = 上传增量 CSV,在应用内审核,再重新导出知识包。
      </p>
    </div>
  );
}
