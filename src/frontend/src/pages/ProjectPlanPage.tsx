import { PageHeader, Panel } from "@/components/PageHeader";
import { ManualBody, parseManual } from "@/components/manual/ManualMarkdown";
import { Button } from "@/components/ui/button";
import { navItemForPath } from "@/lib/labels";
import { PROJECT_PLAN_MARKDOWN } from "@/lib/projectPlanContent";
import { Download, Info } from "lucide-react";
import { useMemo } from "react";

const DOWNLOAD_NAME = "项目规划.md";

function downloadPlan() {
  const blob = new Blob([PROJECT_PLAN_MARKDOWN], {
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

export default function ProjectPlanPage() {
  const nav = navItemForPath("/project-plan");
  const doc = useMemo(() => parseManual(PROJECT_PLAN_MARKDOWN), []);
  const lastIndex = doc.sections.length - 1;

  return (
    <div data-ocid="project_plan.page" className="space-y-4">
      <PageHeader
        title={nav.label}
        description={nav.description}
        actions={
          <Button
            type="button"
            size="sm"
            data-ocid="project_plan.download_button"
            onClick={downloadPlan}
          >
            <Download className="size-4" aria-hidden="true" />
            下载 Markdown
          </Button>
        }
      />

      <section
        data-ocid="project_plan.intro"
        aria-label="规划摘要"
        className="flex gap-3 rounded-lg border border-primary/30 bg-muted/60 px-4 py-4"
      >
        <Info
          className="mt-0.5 size-5 shrink-0 text-primary"
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-1">
          <p className="font-display text-sm font-semibold text-foreground">
            摘要
          </p>
          <p className="text-sm leading-relaxed text-foreground/90">
            {doc.intro}
          </p>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav
          aria-label="规划目录"
          data-ocid="project_plan.toc"
          className="lg:sticky lg:top-4 lg:self-start"
        >
          <ul className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-0.5">
            {doc.sections.map((section, index) => (
              <li key={section.id}>
                <button
                  type="button"
                  data-ocid={`project_plan.toc_link.${index + 1}`}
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
              data-ocid={`project_plan.section.${index + 1}`}
              className={
                index === lastIndex
                  ? "scroll-mt-4 rounded-xl border-2 border-dashed border-primary/40"
                  : "scroll-mt-4"
              }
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
