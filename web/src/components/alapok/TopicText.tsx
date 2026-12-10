import type { ReactNode } from "react";

// Renders the small markdown subset the topic cards use (content/SCHEMA.md): "## " headings, paragraphs,
// "- " and "1. " lists, and **bold**. Nothing else is interpreted, so no HTML from the data reaches the page.

/** A heading's anchor id, e.g. "Hogyan dönt?" -> "hogyan-dont". */
export const headingId = (h: string) =>
  h
    .toLocaleLowerCase("hu")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** The "## " headings of a text, for the table of contents. */
export const headingsOf = (md: string) =>
  md
    .split("\n")
    .filter((l) => l.startsWith("## "))
    .map((l) => l.slice(3).trim());

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={i} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

type Block = { kind: "h"; text: string } | { kind: "p"; text: string } | { kind: "ul"; items: string[]; start: number } | { kind: "ol"; items: string[]; start: number };

const BULLET = /^- /;
const NUMBER = /^(\d{1,2})\. /; // one or two digits: "2021. január" is a sentence, not a list item

function parse(md: string): Block[] {
  const blocks: Block[] = [];
  for (const line of md.split("\n")) {
    const l = line.trim();
    const last = blocks.at(-1);
    if (!l) {
      blocks.push({ kind: "p", text: "" }); // paragraph break marker, dropped below
      continue;
    }
    if (l.startsWith("## ")) blocks.push({ kind: "h", text: l.slice(3).trim() });
    else if (BULLET.test(l)) {
      if (last?.kind === "ul") last.items.push(l.slice(2));
      else blocks.push({ kind: "ul", items: [l.slice(2)], start: 1 });
    } else if (NUMBER.test(l)) {
      const n = Number(l.match(NUMBER)![1]);
      const text = l.replace(NUMBER, "");
      if (last?.kind === "ol") last.items.push(text);
      else blocks.push({ kind: "ol", items: [text], start: n });
    } else if (last?.kind === "p" && last.text) last.text += " " + l;
    else blocks.push({ kind: "p", text: l });
  }
  return blocks.filter((b) => b.kind !== "p" || b.text);
}

export function TopicText({ md }: { md: string }) {
  return (
    <div className="space-y-4 font-text text-[19px] leading-[1.62]">
      {parse(md).map((b, i) => {
        if (b.kind === "h")
          return (
            <h2 key={i} id={headingId(b.text)} className="!mt-9 scroll-mt-20 font-head text-[22px] font-bold leading-tight tracking-[-0.01em]">
              {b.text}
            </h2>
          );
        if (b.kind === "ul")
          return (
            <ul key={i} className="list-disc space-y-2 pl-6 marker:text-ink-soft">
              {b.items.map((t, k) => (
                <li key={k}>{inline(t)}</li>
              ))}
            </ul>
          );
        if (b.kind === "ol")
          return (
            <ol key={i} start={b.start} className="list-decimal space-y-2 pl-6 marker:font-head marker:font-bold">
              {b.items.map((t, k) => (
                <li key={k}>{inline(t)}</li>
              ))}
            </ol>
          );
        return <p key={i}>{inline(b.text)}</p>;
      })}
    </div>
  );
}
