// Ordering the front page: the landing's top stories and the reader's "Neked" list. Pure functions, unit-tested.
import type { Prefs } from "./prefs";
import { writeUp, type Feed, type FeedStory } from "./types";

const soft = (s: string) => s.replace(/­/g, "");
const lower = (s: string) => s.toLocaleLowerCase("hu");

/**
 * Coverage score shared with the pipeline's daily summary (pipeline/src/daily.mjs): outlets that reported the story,
 * world stories counting a fifth (that group has many more outlets), so a world story makes the top only when it is clearly more covered.
 */
export const topScore = (s: FeedStory) => s.reports.length * (s.group === "world" ? 0.2 : 1);

/**
 * The landing's top stories: written-out stories, those from the last 24 hours first, then by coverage (Hungarian
 * and EU preferred, see topScore), then the newest. Without written stories, the most-covered Hungarian headline.
 */
export function pickTop(stories: FeedStory[], ref: string, n = 3): FeedStory[] {
  const since = Date.parse(ref) - 24 * 3600e3;
  const recent = (s: FeedStory) => Number(Date.parse(s.latest) >= since);
  const order = (a: FeedStory, b: FeedStory) => recent(b) - recent(a) || topScore(b) - topScore(a) || b.latest.localeCompare(a.latest);
  const written = stories.filter((s) => writeUp(s));
  if (written.length) return [...written].sort(order).slice(0, n);
  const hu = stories.filter((s) => s.group === "hu");
  const lead = [...(hu.length ? hu : stories)].sort(order)[0];
  return lead ? [lead] : [];
}

/** Everything a reader can pick from, taken from what the feed actually contains, most frequent first. */
export function prefOptions(feed: Feed | null) {
  const stories = feed?.stories ?? [];
  const outletCount = new Map<string, number>();
  const authorCount = new Map<string, { name: string; outlets: Set<string>; n: number }>();
  const topicCount = new Map<string, { term: string; n: number }>();
  for (const s of stories) {
    for (const r of s.reports) {
      outletCount.set(r.outlet, (outletCount.get(r.outlet) ?? 0) + 1);
      const name = r.author?.trim();
      if (name) {
        const a = authorCount.get(lower(name)) ?? { name, outlets: new Set<string>(), n: 0 };
        a.outlets.add(r.outlet);
        a.n++;
        authorCount.set(lower(name), a);
      }
    }
    for (const t of writeUp(s)?.terms ?? []) {
      const k = lower(t.term.trim());
      if (!k) continue;
      const e = topicCount.get(k) ?? { term: t.term.trim(), n: 0 };
      e.n++;
      topicCount.set(k, e);
    }
  }
  const outletName = (id: string) => soft(feed?.outlets.find((o) => o.id === id)?.name ?? id);
  return {
    outlets: (feed?.outlets ?? [])
      .map((o) => ({ id: o.id, name: soft(o.name), group: o.group, count: outletCount.get(o.id) ?? 0 }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "hu")),
    authors: [...authorCount.values()]
      .map((a) => ({ name: a.name, outlets: [...a.outlets].map(outletName), count: a.n }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "hu")),
    topics: [...topicCount.values()].map((t) => ({ term: t.term, count: t.n })).sort((a, b) => b.count - a.count || a.term.localeCompare(b.term, "hu")),
  };
}

/** The story's text a topic is looked for in: headlines, the write-up and its terms. */
function storyText(s: FeedStory) {
  const ai = writeUp(s);
  return lower([s.title, ...s.reports.map((r) => r.title), ...(ai ? [ai.headline, ai.lede, ...ai.body, ...ai.terms.map((t) => t.term)] : [])].join(" \n "));
}

/** Which of the reader's preferences a story matches, one entry per matched value. */
export function matchReasons(s: FeedStory, p: Prefs, outletName: (id: string) => string = (id) => id): string[] {
  const out: string[] = [];
  const category = writeUp(s)?.category ?? s.category;
  if (p.categories.includes(category)) out.push(category);
  const outlets = new Set(s.reports.map((r) => r.outlet));
  for (const o of p.outlets) if (outlets.has(o)) out.push(soft(outletName(o)));
  const authors = new Set(s.reports.map((r) => lower(r.author?.trim() ?? "")).filter(Boolean));
  for (const a of p.authors) if (authors.has(lower(a.trim()))) out.push(a);
  if (p.topics.length) {
    const text = storyText(s);
    for (const t of p.topics) if (t.trim().length >= 3 && text.includes(lower(t.trim()))) out.push(t);
  }
  return out;
}

/** Stories matching the reader's preferences: most matches first, then the newest. */
export function forYou(stories: FeedStory[], p: Prefs, outletName?: (id: string) => string, limit = 6) {
  return stories
    .map((story) => ({ story, reasons: matchReasons(story, p, outletName) }))
    .filter((x) => x.reasons.length > 0)
    .sort((a, b) => b.reasons.length - a.reasons.length || b.story.latest.localeCompare(a.story.latest))
    .slice(0, limit);
}
