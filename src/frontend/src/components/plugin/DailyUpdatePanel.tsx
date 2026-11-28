import { Panel } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { Upload } from "lucide-react";

const DAILY_STEPS = [
  "在应用内点击「手动更新」,上传增量 CSV(带 48 小时重叠窗口)。",
  "在应用内审核并批准新增或变更的方案。",
  "重新导出插件知识包。",
  "把新知识包导入插件。",
  "导出插件记录,并在「选择与修改记录」页导入。",
];

const TARGETS = ["零编造", "零泄露", "零越权承诺"];

export function DailyUpdatePanel() {
  return (
    <Panel
      title="每日更新与试运行"
      bodyClassName="grid gap-4 p-4 text-sm md:grid-cols-2"
    >
      <div data-ocid="plugin.daily_steps">
        <h3 className="font-display text-sm font-semibold">每日更新步骤</h3>
        <p className="mt-2 text-muted-foreground">
          数据整合全部在应用内完成;插件只根据已批准的知识包输出回复建议,不上传、不整合数据。
        </p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5">
          {DAILY_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <Button
          asChild
          size="sm"
          className="mt-3 transition-all hover:-translate-y-px hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-0"
          data-ocid="plugin.manual_update_button"
        >
          <Link to="/upload">
            <Upload className="size-4" aria-hidden="true" />
            手动更新
          </Link>
        </Button>
      </div>
      <div data-ocid="plugin.shadow_advice">
        <h3 className="font-display text-sm font-semibold">
          建议先影子运行 1–2 周
        </h3>
        <p className="mt-2">
          先只看建议、不依赖它回复客户,对照实际回复检查效果。验收目标:
        </p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {TARGETS.map((target) => (
            <li
              key={target}
              className="rounded-md border border-success/30 bg-success/10 px-2.5 py-1 font-medium text-success"
            >
              {target}
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}
