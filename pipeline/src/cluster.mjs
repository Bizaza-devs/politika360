// Groups headlines from different outlets that report the same story.
// Heuristic: overlap of 6-letter word stems (a crude stemmer that suits Hungarian suffixes),
// within a 36-hour window, at most one report per outlet in a story.
import { createHash } from "node:crypto";

const STOP = new Set(
  "a az és is hogy nem meg de egy ez azt ami aki mint már még csak vagy van lesz volt lett ki mi el le fel be után előtt miatt szerint között több újabb új most akkor ezért mert".split(" "),
);

export const tokens = (title) =>
  new Set(
    title
      .toLocaleLowerCase("hu")
      .replace(/[^\p{L}\p{N}\s-]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !STOP.has(w))
      .map((w) => w.slice(0, 6)),
  );

/** Share of the smaller token set that also appears in the other one (0..1). */
export const similarity = (a, b) => {
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / Math.max(1, Math.min(a.size, b.size));
};

const WINDOW_MS = 36 * 3600e3;
const THRESHOLD = 0.5;

export function cluster(items) {
  const clusters = [];
  for (const it of [...items].sort((a, b) => a.published.localeCompare(b.published))) {
    const tk = tokens(`${it.title}`);
    let best = null;
    for (const c of clusters) {
      if (Math.abs(Date.parse(c.latest) - Date.parse(it.published)) > WINDOW_MS) continue;
      if (c.items.some((x) => x.outlet === it.outlet)) continue;
      const s = similarity(tk, c.tokens);
      if (s >= THRESHOLD && (!best || s > best.s)) best = { c, s };
    }
    if (best) {
      best.c.items.push(it);
      for (const x of tk) best.c.tokens.add(x);
      if (it.published > best.c.latest) best.c.latest = it.published;
    } else {
      clusters.push({ tokens: tk, items: [it], latest: it.published });
    }
  }
  return clusters;
}

export const storyId = (url) => `s-${createHash("sha1").update(url).digest("hex").slice(0, 10)}`;

/** Ranking: how many outlets covered it, minus one point per 8 hours of age. */
export const rank = (story, now = Date.now()) => story.reports.length - (now - Date.parse(story.latest)) / (8 * 3600e3);
