import { Panel } from "@/components/PageHeader";
import { NAV_ITEMS } from "@/lib/labels";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

export function QuickLinks({ isAdmin }: { isAdmin: boolean }) {
  const items = NAV_ITEMS.filter(
    (item) => item.path !== "/" && (!item.adminOnly || isAdmin),
  );
  return (
    <Panel title="快速入口">
      <ul
        data-ocid="overview.quicklinks.list"
        className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-3"
      >
        {items.map((item, index) => (
          <li key={item.path} className="bg-card">
            <Link
              to={item.path}
              data-ocid={`overview.quicklinks.link.${index + 1}`}
              className="group flex h-full items-center gap-2 px-4 py-2.5 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {item.label}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {item.description}
                </span>
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
