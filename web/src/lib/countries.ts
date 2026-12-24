import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import eu from "@/content/eu-countries.json";
import { countrySlug } from "./countrySlug";
import { getFeed } from "./news";
import { writeUp } from "./types";

// National news per country, written by pipeline/src/country-news.mjs to data/countries/<CODE>.json. Hungary's page
// is built from the main feed instead (data/articles.json).

export type CountryStory = {
  id: string;
  /** Our Hungarian headline; missing while the story is not translated yet. */
  titleHu?: string;
  summaryHu?: string;
  topic?: string;
  latest: string;
  reports: { outlet: string; title: string; url: string; published: string }[];
  /** Set on Hungarian stories that are written out on their own page. */
  href?: string;
};
export type CountryDoc = {
  code: string;
  generatedAt: string;
  translatedAt?: string;
  model?: string;
  outlets: { id: string; name: string; url: string }[];
  failed: string[];
  stories: CountryStory[];
};
export type CountryInfo = { code: string; name: string; slug: string; euMember: boolean };

export const COUNTRY_INFO: CountryInfo[] = [
  ...eu.countries.map((c) => ({ code: c.code, name: c.name, slug: countrySlug(c.name), euMember: true })),
  ...[
    ["GB", "Egyesült Királyság"], ["CH", "Svájc"], ["NO", "Norvégia"], ["IS", "Izland"], ["RS", "Szerbia"], ["UA", "Ukrajna"],
    ["BA", "Bosznia-Hercegovina"], ["ME", "Montenegró"], ["MK", "Észak-Macedónia"], ["AL", "Albánia"], ["XK", "Koszovó"],
    ["MD", "Moldova"], ["TR", "Törökország"], ["BY", "Belarusz"], ["RU", "Oroszország"],
  ].map(([code, name]) => ({ code, name, slug: countrySlug(name), euMember: false })),
].sort((a, b) => a.name.localeCompare(b.name, "hu"));

/** The EU's own data on a member state (head of state, government, ...), or null outside the EU. */
export const euFacts = (code: string) => eu.countries.find((c) => c.code === code) ?? null;
export const euVerifiedAt = eu.verifiedAt;

function hungary(): CountryDoc | null {
  const feed = getFeed();
  if (!feed) return null;
  const plain = (s: string) => s.replace(/\u00ad/g, "");
  return {
    code: "HU",
    generatedAt: feed.generatedAt,
    outlets: feed.outlets.filter((o) => o.group === "hu").map((o) => ({ id: o.id, name: plain(o.name), url: o.url })),
    failed: feed.failed.map((f) => f.id),
    stories: feed.stories
      .filter((s) => s.group === "hu" && (writeUp(s)?.category ?? s.category) === "Magyarország")
      .sort((a, b) => b.latest.localeCompare(a.latest))
      .slice(0, 24)
      .map((s) => {
        const ai = writeUp(s);
        return { id: s.id, titleHu: ai?.headline ?? s.title, ...(ai ? { summaryHu: ai.lede, href: `/hir/${s.id}/` } : {}), latest: s.latest, reports: s.reports };
      }),
  };
}

export function getCountry(code: string): CountryDoc | null {
  if (code === "HU") return hungary();
  const p = join(process.cwd(), "src", "content", "countries", `${code}.json`);
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as CountryDoc) : null;
}
