import { readMinutes, writeUp, type Feed, type FeedStory, type NewsItem } from "./types";

// What a page does not show does not have to be sent. Everything passed to a client component is written into the
// HTML and twice more into the prefetch files, so a story page that carried the whole feed weighed about 1 MB.

/** The front page's feed: full stories without the text that only their own page shows. */
export function frontFeed(feed: Feed | null): Feed | null {
  if (!feed) return null;
  return {
    ...feed,
    stories: feed.stories.map((s) => {
      const ai = writeUp(s);
      if (!ai) return s;
      const { views: _views, background: _background, notes: _notes, subheads: _subheads, check: _check, ...rest } = ai;
      void [_views, _background, _notes, _subheads, _check];
      return { ...s, ai: { ...rest, body: [], minutes: readMinutes(ai) } };
    }),
  };
}

/** A story page's feed: that story only, with the outlets of its own group. */
export function storyFeed(feed: Feed | null, story: FeedStory): Feed {
  return {
    version: feed?.version ?? 2,
    generatedAt: feed?.generatedAt ?? story.latest,
    windowHours: feed?.windowHours ?? 48,
    outlets: (feed?.outlets ?? []).filter((o) => o.group === story.group),
    failed: feed?.failed ?? [],
    stories: [story],
  };
}

/** The hand-written news as link targets: slug and headline, no text. */
export const newsLinks = (news: NewsItem[]): NewsItem[] => news.map((n) => ({ ...n, lede: "", body: [], furtherReading: undefined }));

const STOP = new Set("a az és is hogy nem egy ezt azt után miatt szerint között volt lesz".split(" "));
const stems = (t: string) => new Set(t.toLocaleLowerCase("hu").split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && !STOP.has(w)).map((w) => w.slice(0, 6)));

/** Share of the smaller text's word stems that the other one has too (0..1). */
export function overlap(a: string, b: string): number {
  const x = stems(a);
  const y = stems(b);
  let n = 0;
  for (const w of x) if (y.has(w)) n++;
  return n / Math.max(1, Math.min(x.size, y.size));
}

/**
 * Written stories that report the same event under different source headlines (typically international ones): keeps
 * the one more outlets covered. The bar is high: two EU payments to two countries score about 0.6. The other keeps its own page; it is only left out of the front page's lists.
 */
export function withoutRepeats(stories: FeedStory[]): FeedStory[] {
  const text = (s: FeedStory) => (writeUp(s) ? `${writeUp(s)!.headline} ${writeUp(s)!.lede}` : "");
  const written = stories.filter((s) => writeUp(s)).sort((a, b) => b.reports.length - a.reports.length || b.latest.localeCompare(a.latest));
  const kept: FeedStory[] = [];
  const dropped = new Set<string>();
  for (const s of written) {
    if (kept.some((k) => writeUp(k)!.category === writeUp(s)!.category && overlap(text(k), text(s)) >= 0.8)) dropped.add(s.id);
    else kept.push(s);
  }
  return dropped.size ? stories.filter((s) => !dropped.has(s.id)) : stories;
}
