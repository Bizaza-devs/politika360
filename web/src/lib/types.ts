// Shared types for news items and explanations (see /content/SCHEMA-hirek.md).

export interface NewsItem {
  slug: string;
  date: string;
  category: "Magyarország" | "EU" | "Világ";
  headline: string;
  lede: string;
  body: string[];
  source: { publisher: string; title: string; url: string };
  furtherReading?: { publisher: string; url: string }[];
  related?: string[];
  verifiedAt: string;
}

export interface Diagram {
  type: "flow" | "bars" | "split";
  title: string;
  items: { label: string; value?: number; note?: string }[];
  unit?: string;
  source?: string;
}

export interface Explain {
  id: string;
  term: string;
  aliases?: string[];
  short: string;
  example: string;
  why: string;
  connections?: { label: string; termId?: string; newsSlug?: string }[];
  diagram?: Diagram;
  sources: { publisher: string; url: string }[];
}

export type Segment = { kind: "text"; text: string } | { kind: "term"; text: string; id: string };

/** Splits "a [[minősített többség|minositett-tobbseg]] kell" into text and term segments. */
export function parseMarked(paragraph: string): Segment[] {
  const out: Segment[] = [];
  const re = /\[\[([^\]|]+)\|([^\]]+)\]\]/g;
  let last = 0;
  for (const m of paragraph.matchAll(re)) {
    if (m.index! > last) out.push({ kind: "text", text: paragraph.slice(last, m.index) });
    out.push({ kind: "term", text: m[1], id: m[2].trim() });
    last = m.index! + m[0].length;
  }
  if (last < paragraph.length) out.push({ kind: "text", text: paragraph.slice(last) });
  return out;
}

const norm = (s: string) =>
  s
    .toLocaleLowerCase("hu")
    .replace(/[„”"'’.,;:!?()\[\]–—-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Finds the best explanation for a free text selection: the longest term or alias it contains or is part of. */
export function matchExplain(selection: string, explains: Record<string, Explain>): Explain | null {
  const sel = norm(selection);
  if (sel.length < 3) return null;
  let best: { e: Explain; len: number } | null = null;
  for (const e of Object.values(explains)) {
    for (const cand of [e.term, ...(e.aliases ?? [])]) {
      const c = norm(cand);
      if (c.length < 3) continue;
      if (sel.includes(c) || (c.includes(sel) && sel.length >= 5)) {
        if (!best || c.length > best.len) best = { e, len: c.length };
      }
    }
  }
  return best?.e ?? null;
}
