import "server-only";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Explain, Feed, NewsItem } from "./types";

const root = join(process.cwd(), "src", "content");

function readJson<T>(...parts: string[]): T {
  return JSON.parse(readFileSync(join(root, ...parts), "utf8")) as T;
}

export function getNews(): NewsItem[] {
  const indexPath = join(root, "news", "index.json");
  if (!existsSync(indexPath)) return [];
  const slugs = readJson<string[]>("news", "index.json");
  return slugs.map((slug) => readJson<NewsItem>("news", `${slug}.json`));
}

export function getExplains(): Record<string, Explain> {
  const dir = join(root, "explain");
  if (!existsSync(dir)) return {};
  const out: Record<string, Explain> = {};
  for (const file of readdirSync(dir)) {
    if (!file.endsWith(".json")) continue;
    const e = readJson<Explain>("explain", file);
    out[e.id] = e;
  }
  return out;
}

/** Stories from the 13 outlets, written by the pipeline to data/articles.json and copied in by sync-content. */
export function getFeed(): Feed | null {
  const p = join(root, "articles.json");
  if (!existsSync(p)) return null;
  const feed = readJson<Feed>("articles.json");
  // Files written before the EU/world sources (version 1) have no groups or categories:
  // everything in them came from the Hungarian outlets.
  return {
    ...feed,
    outlets: feed.outlets.map((o) => ({ ...o, group: o.group ?? "hu" })),
    stories: feed.stories.map((s) => ({ ...s, group: s.group ?? "hu", category: s.category ?? "Magyarország" })),
  };
}

/** Newest news date, formatted for the masthead, e.g. "hétfő, november 30." */
export function editionDate(news: NewsItem[]): string {
  const newest = news.map((n) => n.date).sort().at(-1) ?? new Date().toISOString().slice(0, 10);
  return new Intl.DateTimeFormat("hu-HU", { weekday: "long", month: "long", day: "numeric", timeZone: "Europe/Budapest" }).format(
    new Date(`${newest}T12:00:00Z`),
  );
}
