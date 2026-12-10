// Links from the news to the "Alapok" topic pages. The matching is explicit: each topic has a keyword list in
// content/topics/links.json, and a text matches when one of its keywords starts a word in it (so Hungarian
// endings still match: "Országgyűlés" also finds "Országgyűlésen"). No fuzzy guessing.
// Safe to use in client components: it only imports two small JSON files.
import index from "@/content/topics/index.json";
import links from "@/content/topics/links.json";

export type TopicGroup = "Magyarország" | "EU";
export type TopicLink = { slug: string; title: string; group: TopicGroup };

type LinkEntry = { group: TopicGroup; keywords: string[] };
const table = links as Record<string, LinkEntry>;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const matchers = (index as { slug: string; title: string }[])
  .filter((t) => table[t.slug])
  .map((t) => ({
    topic: { slug: t.slug, title: t.title, group: table[t.slug].group } satisfies TopicLink,
    patterns: table[t.slug].keywords.map((k) => ({ length: k.length, re: new RegExp(`(?<![\\p{L}\\p{N}])${escape(k)}`, "iu") })),
  }));

/** Every topic a text mentions, the earliest mention first (a longer keyword wins a tie). */
export function topicsIn(text: string | undefined): TopicLink[] {
  if (!text) return [];
  const hits: { topic: TopicLink; at: number; length: number }[] = [];
  for (const m of matchers) {
    let best: { at: number; length: number } | null = null;
    for (const p of m.patterns) {
      const at = text.search(p.re);
      if (at >= 0 && (!best || at < best.at || (at === best.at && p.length > best.length))) best = { at, length: p.length };
    }
    if (best) hits.push({ topic: m.topic, ...best });
  }
  return hits.sort((a, b) => a.at - b.at || b.length - a.length).map((h) => h.topic);
}

/**
 * The one topic to suggest for an explanation: what the term itself names first, then what its
 * explanation text mentions. `texts` is in that order of priority.
 */
export function topicFor(...texts: (string | undefined)[]): TopicLink | null {
  for (const t of texts) {
    const hit = topicsIn(t)[0];
    if (hit) return hit;
  }
  return null;
}

/** Distinct topics for a list of terms (a story's highlighted terms), in the terms' order. */
export function topicsForTerms(terms: string[], max = 3): TopicLink[] {
  const out: TopicLink[] = [];
  for (const term of terms) {
    for (const t of topicsIn(term)) if (!out.some((o) => o.slug === t.slug)) out.push(t);
  }
  return out.slice(0, max);
}
