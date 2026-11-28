import { Panel } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreatePluginKey, useServerPluginPack } from "@/hooks/usePluginData";
import { resolvePackEndpoint } from "@/lib/extension";
import { formatDateTime } from "@/lib/format";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { PluginKeyList } from "./PluginKeyList";

function CopyButton({
  text,
  label,
  ocid,
}: {
  text: string | undefined;
  label: string;
  ocid: string;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(`${label}已复制`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("复制失败,请手动选中文字复制");
    }
  };
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="shrink-0 gap-1.5"
      disabled={!text}
      data-ocid={ocid}
      onClick={() => void copy()}
    >
      {copied ? (
        <Check className="size-4 text-success" aria-hidden="true" />
      ) : (
        <Copy className="size-4" aria-hidden="true" />
      )}
      复制
    </Button>
  );
}

function PackUrlField() {
  const endpoint = useQuery({
    queryKey: ["pluginPackEndpoint"],
    queryFn: resolvePackEndpoint,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const pack = useServerPluginPack();
  return (
    <div className="space-y-1.5" data-ocid="plugin.sync.url_section">
      <Label htmlFor="plugin-pack-url">知识包地址(粘贴到插件设置页)</Label>
      <div className="flex gap-2">
        <Input
          id="plugin-pack-url"
          readOnly
          value={
            endpoint.data?.url ??
            (endpoint.isError ? "未能读取应用地址,请刷新页面重试" : "读取中…")
          }
          className="font-mono text-xs"
          onFocus={(e) => e.currentTarget.select()}
          data-ocid="plugin.sync.url_input"
        />
        <CopyButton
          text={endpoint.data?.url}
          label="知识包地址"
          ocid="plugin.sync.copy_url_button"
        />
      </div>
      <p
        className="text-xs text-muted-foreground"
        data-ocid="plugin.sync.pack_status"
      >
        {pack.data
          ? `当前插件将同步:版本 ${pack.data.version},已批准回复选项 ${pack.data.options.length} 条,群名对应 ${pack.data.groups.length} 个(生成于 ${formatDateTime(pack.data.generatedAt)})。`
          : pack.isError
            ? "暂时读不到服务器知识包概况,不影响插件同步。"
            : "正在读取服务器知识包概况…"}
      </p>
    </div>
  );
}

function SecretReveal({
  name,
  secret,
  onDone,
}: {
  name: string;
  secret: string;
  onDone: () => void;
}) {
  return (
    <output
      data-ocid="plugin.sync.secret_panel"
      className="block space-y-2 rounded-md border border-warning/60 bg-warning/15 p-3"
    >
      <p className="font-medium">
        访问密钥「{name}
        」已创建。密钥只显示这一次,请立即复制并粘贴到插件设置页。
      </p>
      <div className="flex gap-2">
        <Input
          readOnly
          value={secret}
          aria-label="新建的访问密钥"
          className="bg-card font-mono text-xs"
          onFocus={(e) => e.currentTarget.select()}
          data-ocid="plugin.sync.secret_input"
        />
        <CopyButton
          text={secret}
          label="访问密钥"
          ocid="plugin.sync.copy_secret_button"
        />
      </div>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        data-ocid="plugin.sync.secret_close_button"
        onClick={onDone}
      >
        我已保存,隐藏密钥
      </Button>
    </output>
  );
}

export function AutoSyncPanel() {
  const create = useCreatePluginKey();
  const [name, setName] = useState("");
  const [created, setCreated] = useState<{
    name: string;
    secret: string;
  } | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const captured = name.trim() || "我的浏览器插件";
    setName("");
    create.mutate(captured, {
      onSuccess: (res) => {
        setCreated({ name: res.key.name || captured, secret: res.secret });
        toast.success("访问密钥已创建,请复制保存");
      },
      onError: () => setName((cur) => (cur === "" ? captured : cur)),
    });
  };

  return (
    <Panel
      title="自动同步"
      actions={
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <RefreshCw className="size-3.5" aria-hidden="true" />
          打开 WhatsApp 时及每 30 分钟
        </span>
      }
      bodyClassName="grid gap-5 p-4 text-sm lg:grid-cols-2"
    >
      <div className="space-y-4" data-ocid="plugin.sync.panel">
        <PackUrlField />
        <form onSubmit={submit} className="space-y-1.5">
          <Label htmlFor="plugin-key-name">新建个人访问密钥</Label>
          <div className="flex gap-2">
            <Input
              id="plugin-key-name"
              value={name}
              maxLength={60}
              placeholder="例如:办公室电脑"
              onChange={(e) => setName(e.target.value)}
              data-ocid="plugin.sync.key_name_input"
            />
            <Button
              type="submit"
              size="sm"
              className="shrink-0 gap-1.5"
              disabled={create.isPending}
              data-ocid="plugin.sync.create_key_button"
            >
              {create.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="size-4" aria-hidden="true" />
              )}
              新建访问密钥
            </Button>
          </div>
          {create.isError && (
            <p
              className="text-xs text-destructive"
              data-ocid="plugin.sync.error_state"
            >
              新建失败,请稍后重试。
            </p>
          )}
        </form>
        {created && (
          <SecretReveal
            name={created.name}
            secret={created.secret}
            onDone={() => setCreated(null)}
          />
        )}
        <div className="flex gap-2 rounded-md border bg-muted px-3 py-2">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-success"
            aria-hidden="true"
          />
          <p>
            插件凭密钥只下载已批准、已脱敏的知识包,从不上传聊天内容。每台电脑建议单独建一个密钥;电脑丢失或不再使用时撤销对应密钥即可。
          </p>
        </div>
      </div>
      <div className="space-y-2">
        <h3 className="font-display text-sm font-semibold">已有访问密钥</h3>
        <PluginKeyList />
      </div>
    </Panel>
  );
}
