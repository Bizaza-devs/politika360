import "server-only";
import { COUNTRY_INFO, getCountry } from "./countries";
import { getExplains, getFeed } from "./news";
import { getArchive, getPeopleIndex } from "./politicians";
import { getTopic, getTopicIndex } from "./topics";
import { writeUp } from "./types";

/** One searchable thing: kind, title, text, address (internal path), and for stories the date. Short keys: the file is downloaded. */
export type SearchItem = { k: "hir" | "ember" | "alap" | "fogalom" | "orszag" | "kulfold"; t: string; x?: string; u: string; d?: string };

/** Everything the site can find: written stories, politicians, Alapok topics, checked terms, countries and their news. */
export function buildSearchIndex(): SearchItem[] {
  const stories = new Map([...getArchive(), ...(getFeed()?.stories ?? [])].filter((s) => writeUp(s)).map((s) => [s.id, s]));
  return [
    ...[...stories.values()]
      .sort((a, b) => b.latest.localeCompare(a.latest))
      .slice(0, 1500)
      .map((s): SearchItem => {
        const ai = writeUp(s)!;
        return { k: "hir", t: ai.headline, x: ai.lede.slice(0, 180), u: `/hir/${s.id}/`, d: s.latest.slice(0, 10) };
      }),
    ...(getPeopleIndex()?.people ?? []).map((p): SearchItem => ({ k: "ember", t: p.name, x: p.role, u: `/politikusok/${p.slug}/` })),
    ...getTopicIndex().map((t): SearchItem => ({ k: "alap", t: t.title, x: getTopic(t.slug).summary30s.slice(0, 180), u: `/alapok/${t.slug}/` })),
    ...Object.values(getExplains()).map((e): SearchItem => ({ k: "fogalom", t: e.term, x: e.short, u: `/kereses/?q=${encodeURIComponent(e.term)}` })),
    ...COUNTRY_INFO.map((c): SearchItem => ({ k: "orszag", t: c.name, x: "Friss hírek az ország saját lapjaiból", u: `/orszagok/${c.slug}/` })),
    ...COUNTRY_INFO.filter((c) => c.code !== "HU").flatMap((c) =>
      (getCountry(c.code)?.stories ?? [])
        .filter((s) => s.titleHu)
        .map((s): SearchItem => ({ k: "kulfold", t: s.titleHu!, x: c.name, u: `/orszagok/${c.slug}/`, d: s.latest.slice(0, 10) })),
    ),
  ];
}
