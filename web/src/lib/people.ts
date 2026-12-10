// Politicians of content/politicians (see /pipeline/scripts/refresh-politicians.mjs): types, and finding their
// names in story text so each name can link to the person's page. Safe to use in client components.
import index from "@/content/politicians/index.json";

export interface SourceRef {
  publisher: string;
  title: string;
  url: string;
}

export interface Period {
  from: string;
  /** null while the period is still going on. */
  to: string | null;
  title: string;
  sentences: { text: string; refs: number[] }[];
  sources: SourceRef[];
}

export interface Person {
  slug: string;
  name: string;
  qid?: string;
  description?: string | null;
  wikipedia?: string;
  facts?: {
    born: string | null;
    birthPlace: string | null;
    parties: { name: string; since: string | null; until: string | null }[];
    positions: { title: string; since: string | null; until: string | null }[];
    source: SourceRef;
    verifiedAt: string;
  };
  photo?: { src: string; width?: number; height?: number; page: string; author: string; licence: string; licenceUrl?: string | null } | null;
  timeline: Period[];
}

export interface PersonEntry {
  slug: string;
  name: string;
  wiki: string;
  group: string;
  role: string;
  aliases?: string[];
  showParties?: boolean;
  /** Hand-checked party list, used instead of Wikidata's when that one is wrong (with partiesSource). */
  parties?: { name: string; since: string | null; until: string | null }[];
  partiesSource?: SourceRef & { note?: string };
}

export interface PeopleIndex {
  criterion: string;
  criterionSources: SourceRef[];
  verifiedAt: string;
  groups: string[];
  people: PersonEntry[];
}

export const PEOPLE: PersonEntry[] = (index as PeopleIndex).people;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The same rule as pipeline/src/people.mjs: the full name, a final a/e may lengthen, a short ending may follow.
const alt = (n: string) => (/[ae]$/.test(n) ? `${esc(n)}|${esc(n.slice(0, -1))}${n.endsWith("a") ? "á" : "é"}` : esc(n));
const NAMES = PEOPLE.flatMap((p) => [p.name, ...(p.aliases ?? [])].map((n) => ({ n, slug: p.slug }))).sort((a, b) => b.n.length - a.n.length);
const RE = NAMES.length ? new RegExp(`(?<!\\p{L})(${NAMES.map((x) => alt(x.n)).join("|")})(-?[a-záéíóöőúüű]{0,6})(?!\\p{L})`, "gu") : null;

const slugFor = (matched: string) => {
  const hit = NAMES.find((x) => matched === x.n || (/[ae]$/.test(x.n) && matched === x.n.slice(0, -1) + (x.n.endsWith("a") ? "á" : "é")));
  return hit?.slug;
};

export type NamePart = { kind: "text"; text: string } | { kind: "person"; text: string; slug: string };

/** Splits text into plain parts and the people's names (with their ending), each person linked once per call. */
export function splitNames(text: string, seen = new Set<string>()): NamePart[] {
  if (!RE) return [{ kind: "text", text }];
  const out: NamePart[] = [];
  let last = 0;
  for (const m of text.matchAll(RE)) {
    const slug = slugFor(m[1]);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    if (m.index! > last) out.push({ kind: "text", text: text.slice(last, m.index) });
    out.push({ kind: "person", text: m[0], slug });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}

/** The person whose Wikipedia article this is (by Hungarian title), if we have a page about them. */
export const personByWikiTitle = (title: string) => PEOPLE.find((p) => p.wiki === title || p.name === title);

/** "2026", "2026-05" or "2026-05-09" -> "2026", "2026. május", "2026. május 9." */
export function huDate(d: string | null | undefined): string {
  if (!d) return "";
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(d);
  if (!m) return d;
  const months = ["január", "február", "március", "április", "május", "június", "július", "augusztus", "szeptember", "október", "november", "december"];
  if (!m[2]) return m[1];
  if (!m[3]) return `${m[1]}. ${months[Number(m[2]) - 1]}`;
  return `${m[1]}. ${months[Number(m[2]) - 1]} ${Number(m[3])}.`;
}
