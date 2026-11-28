import { Fragment, type ReactNode } from "react";

export interface ManualSection {
  id: string;
  title: string;
  body: string[];
}

export interface ManualDoc {
  title: string;
  intro: string;
  sections: ManualSection[];
}

/** Splits the manual markdown into a title, intro quote and "## " sections. */
export function parseManual(markdown: string): ManualDoc {
  const lines = markdown.split("\n");
  let title = "";
  const introLines: string[] = [];
  const sections: ManualSection[] = [];
  let current: ManualSection | null = null;
  for (const line of lines) {
    if (line.startsWith("# ")) {
      title = line.slice(2).trim();
    } else if (line.startsWith("## ")) {
      const heading = line.slice(3).trim();
      current = {
        id: `section-${sections.length + 1}`,
        title: heading,
        body: [],
      };
      sections.push(current);
    } else if (current) {
      current.body.push(line);
    } else if (line.startsWith("> ")) {
      introLines.push(line.slice(2));
    }
  }
  return { title, intro: introLines.join(" "), sections };
}

function renderInline(text: string): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  let offset = 0;
  return parts.map((part) => {
    const key = `${offset}-${part.length}`;
    offset += part.length;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={key}>{part}</Fragment>;
  });
}

interface ListItem {
  id: string;
  text: string;
  children: string[];
}

type Block =
  | { id: string; kind: "h3"; text: string }
  | { id: string; kind: "p"; text: string }
  | { id: string; kind: "ul" | "ol"; items: ListItem[] };

function toBlocks(body: string[]): Block[] {
  const blocks: Block[] = [];
  for (const raw of body) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    const id = `b-${blocks.length}`;
    const last = blocks[blocks.length - 1];
    if (line.startsWith("### ")) {
      blocks.push({ id, kind: "h3", text: line.slice(4).trim() });
    } else if (/^\s+\d+\.\s/.test(line) && last && last.kind !== "h3") {
      const lastItem =
        last.kind === "p" ? null : last.items[last.items.length - 1];
      if (lastItem) lastItem.children.push(line.replace(/^\s+\d+\.\s/, ""));
    } else if (line.startsWith("- ")) {
      const item = { id: `${id}-0`, text: line.slice(2), children: [] };
      if (last?.kind === "ul") {
        last.items.push({ ...item, id: `${last.id}-${last.items.length}` });
      } else blocks.push({ id, kind: "ul", items: [item] });
    } else if (/^\d+\.\s/.test(line)) {
      const item = {
        id: `${id}-0`,
        text: line.replace(/^\d+\.\s/, ""),
        children: [],
      };
      if (last?.kind === "ol") {
        last.items.push({ ...item, id: `${last.id}-${last.items.length}` });
      } else blocks.push({ id, kind: "ol", items: [item] });
    } else {
      blocks.push({ id, kind: "p", text: line });
    }
  }
  return blocks;
}

export function ManualBody({ body }: { body: string[] }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-foreground/90">
      {toBlocks(body).map((block) => {
        if (block.kind === "h3") {
          return (
            <h3
              key={block.id}
              className="pt-2 font-display text-sm font-semibold text-foreground"
            >
              {block.text}
            </h3>
          );
        }
        if (block.kind === "p") {
          return <p key={block.id}>{renderInline(block.text)}</p>;
        }
        const ListTag = block.kind === "ul" ? "ul" : "ol";
        return (
          <ListTag
            key={block.id}
            className={
              block.kind === "ul"
                ? "list-disc space-y-1.5 pl-5 marker:text-muted-foreground"
                : "list-decimal space-y-1.5 pl-5 marker:text-muted-foreground"
            }
          >
            {block.items.map((item) => (
              <li key={item.id}>
                {renderInline(item.text)}
                {item.children.length > 0 && (
                  <ol className="mt-1 list-decimal space-y-1 pl-5 text-muted-foreground">
                    {item.children.map((child) => (
                      <li key={`${item.id}-${child}`}>{renderInline(child)}</li>
                    ))}
                  </ol>
                )}
              </li>
            ))}
          </ListTag>
        );
      })}
    </div>
  );
}
