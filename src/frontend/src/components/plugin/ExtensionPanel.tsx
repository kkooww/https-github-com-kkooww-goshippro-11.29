import { Panel } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { createZip, downloadBlob, fileStamp } from "@/lib/exporters";
import { buildExtensionEntries, resolvePackEndpoint } from "@/lib/extension";
import { errorText } from "@/lib/format";
import { APP_NAME } from "@/lib/labels";
import { PACK_FORMAT_VERSION } from "@/lib/pluginTypes";
import { Loader2, Puzzle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const INSTALL_STEPS = [
  "解压下载的插件压缩包,放在一个不会被删除的文件夹里。",
  "在 Chrome 地址栏打开 chrome://extensions。",
  "打开右上角的「开发者模式」。",
  "点击「加载已解压的扩展程序」,选择刚才解压出的文件夹。",
  "打开 web.whatsapp.com 并登录。",
  "在插件设置页粘贴上方「自动同步」里的知识包地址和访问密钥,点「保存并同步」。",
];

const PLUGIN_NOTES = [
  "只把建议填入消息输入框,由你自己手动发送,插件绝不会自动发送。",
  "只从工作台下载已批准的知识包(打开 WhatsApp 网页版时和每 30 分钟一次);聊天内容和使用记录只保存在这台电脑上,不会上传。",
  "带有一键总开关,随时可以整体关闭。",
  "遇到报价、退款、赔偿、账单、取消订单、到货时间承诺等内容,只提示「须转人工」,不给建议。",
  "群名对不上客户时不显示建议;只使用已批准的方案。",
  "自动同步不可用时,仍可导出知识包 JSON 在插件设置页手动导入。",
];

export function ExtensionPanel() {
  const [building, setBuilding] = useState(false);

  const download = async () => {
    setBuilding(true);
    try {
      const packUrl = await resolvePackEndpoint()
        .then((e) => e.url)
        .catch(() => undefined);
      const zip = createZip(
        buildExtensionEntries({
          appName: APP_NAME,
          formatVersion: PACK_FORMAT_VERSION,
          packUrl,
        }),
      );
      downloadBlob(zip, `goshippro_chrome_plugin_${fileStamp()}.zip`);
      toast.success("浏览器插件已下载,请按下方步骤安装");
    } catch (error) {
      toast.error(`生成插件失败:${errorText(error)}`);
    } finally {
      setBuilding(false);
    }
  };

  return (
    <Panel
      title="浏览器插件"
      actions={
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="gap-1.5"
          disabled={building}
          data-ocid="plugin.download_extension_button"
          onClick={() => void download()}
        >
          {building ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Puzzle className="size-4" aria-hidden="true" />
          )}
          下载浏览器插件
        </Button>
      }
      bodyClassName="grid gap-4 p-4 text-sm md:grid-cols-2"
    >
      <div data-ocid="plugin.install_guide">
        <h3 className="font-display text-sm font-semibold">安装步骤</h3>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5">
          {INSTALL_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
      <div data-ocid="plugin.notes">
        <h3 className="font-display text-sm font-semibold">插件会做什么</h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          {PLUGIN_NOTES.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}
