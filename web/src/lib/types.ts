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

export interface FeedReport {
  outlet: string;
  title: string;
  url: string;
  published: string;
}

export interface FeedStory {
  title: string;
  latest: string;
  reports: FeedReport[];
}

export interface Feed {
  fetchedAt: string;
  outlets: { id: string; name: string; url: string }[];
  failed: { id: string; error: string }[];
  stories: FeedStory[];
}

export type Segment ={ kind: "text"; text: string } | { kind: "term"; text: string; id: string };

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

/**
 * Marks known terms inside a plain headline (longest match first, case-insensitive),
 * so headlines from other outlets become explainable too.
 */
export function markTerms(title: string, explains: Record<string, Explain>): Segment[] {
  const cands = Object.values(explains)
    .flatMap((e) => [e.term, ...(e.aliases ?? [])].map((c) => ({ c, id: e.id })))
    .filter((x) => x.c.length >= 4)
    .sort((a, b) => b.c.length - a.c.length);
  const lower = title.toLocaleLowerCase("hu");
  const taken: { start: number; end: number; id: string }[] = [];
  for (const { c, id } of cands) {
    const needle = c.toLocaleLowerCase("hu");
    let from = 0;
    for (;;) {
      const i = lower.indexOf(needle, from);
      if (i < 0) break;
      const end = i + needle.length;
      const boundaryBefore = i === 0 || !/\p{L}/u.test(lower[i - 1]);
      if (boundaryBefore && !taken.some((t) => i < t.end && end > t.start) && !taken.some((t) => t.id === id)) {
        taken.push({ start: i, end, id });
      }
      from = end;
    }
  }
  taken.sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let last = 0;
  for (const t of taken) {
    if (t.start > last) out.push({ kind: "text", text: title.slice(last, t.start) });
    out.push({ kind: "term", text: title.slice(t.start, t.end), id: t.id });
    last = t.end;
  }
  if (last < title.length) out.push({ kind: "text", text: title.slice(last) });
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
