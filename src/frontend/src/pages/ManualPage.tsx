import { PageHeader, Panel } from "@/components/PageHeader";
import { ManualBody, parseManual } from "@/components/manual/ManualMarkdown";
import { Button } from "@/components/ui/button";
import { navItemForPath } from "@/lib/labels";
import { MANUAL_MARKDOWN } from "@/lib/manualContent";
import { Download } from "lucide-react";
import { useMemo } from "react";

const DOWNLOAD_NAME = "执行手册v2.md";

function downloadManual() {
  const blob = new Blob([MANUAL_MARKDOWN], {
    type: "text/markdown;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = DOWNLOAD_NAME;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function jumpTo(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

export default function ManualPage() {
  const nav = navItemForPath("/manual");
  const doc = useMemo(() => parseManual(MANUAL_MARKDOWN), []);

  return (
    <div data-ocid="manual.page" className="space-y-4">
      <PageHeader
        title={nav.label}
        description={nav.description}
        actions={
          <Button
            type="button"
            size="sm"
            data-ocid="manual.download_button"
            onClick={downloadManual}
          >
            <Download className="size-4" aria-hidden="true" />
            下载 Markdown
          </Button>
        }
      />

      <p
        data-ocid="manual.intro"
        className="rounded-lg border bg-muted/50 px-4 py-3 text-sm text-muted-foreground"
      >
        {doc.intro}
      </p>

      <div className="grid gap-4 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav
          aria-label="手册目录"
          data-ocid="manual.toc"
          className="lg:sticky lg:top-4 lg:self-start"
        >
          <ul className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-0.5">
            {doc.sections.map((section, index) => (
              <li key={section.id}>
                <button
                  type="button"
                  data-ocid={`manual.toc_link.${index + 1}`}
                  onClick={() => jumpTo(section.id)}
                  className="w-full rounded-md border bg-card px-3 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:border-transparent lg:bg-transparent"
                >
                  {section.title}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-4">
          {doc.sections.map((section, index) => (
            <div
              key={section.id}
              id={section.id}
              data-ocid={`manual.section.${index + 1}`}
              className="scroll-mt-4"
            >
              <Panel title={section.title} bodyClassName="px-4 py-4">
                <ManualBody body={section.body} />
              </Panel>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
