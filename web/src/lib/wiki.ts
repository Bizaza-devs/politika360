// Looks up a selection on Wikipedia, like following a link: Hungarian first, then English.
// Public APIs with CORS (no key): the Action API's full-text search (origin=*) finds the title,
// the REST page/summary endpoint gives a short extract and a thumbnail.
// Text from Wikipedia is CC BY-SA 4.0: the note always links the article and the licence.

/** One line of the infobox, e.g. { label: "Párt", value: "Likud" }. */
export type InfoRow = { label: string; value: string };

export type WikiSummary = {
  lang: "hu" | "en";
  /** The article title, or the Hungarian Wikidata label when the article is English. */
  title: string;
  /** "person" and "org" get an infobox (rows from Wikidata); everything else a plain summary. */
  kind: "person" | "org" | "other";
  facts: InfoRow[];
  /** Short description from Wikidata, e.g. "izraeli politikus". */
  description?: string;
  /** The first sentences of the article, trimmed to a few sentences. */
  extract: string;
  url: string;
  thumbnail?: { src: string; width: number; height: number };
};

const LANGS = ["hu", "en"] as const;

// Hungarian case endings, longest first, so "Eisenkotot" -> "Eisenkot" and "Magyar Pétert" -> "Magyar Péter".
const SUFFIXES = [
  "nak", "nek", "ban", "ben", "ból", "ből", "ról", "ről", "tól", "től", "hoz", "hez", "höz", "nál", "nél",
  "val", "vel", "ért", "ként", "ot", "et", "öt", "at", "on", "en", "ön", "ra", "re", "ba", "be", "ig", "ék", "t", "é", "n",
].sort((a, b) => b.length - a.length);

const cap = (s: string) => (s ? s[0].toLocaleUpperCase("hu") + s.slice(1) : s);

/**
 * Title candidates for a selection, most literal first: the text itself, then the last word with a case
 * ending removed, then adjectives made from place names ("izraeli" -> "Izrael", "brüsszeli" -> "Brüsszel").
 */
export function candidates(selection: string): string[] {
  const text = selection
    .replace(/[„”"“'’.,;:!?()[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length < 2) return [];
  const out = [text];
  const words = text.split(" ");
  const last = words.at(-1)!;
  const head = words.slice(0, -1).join(" ");
  const join = (w: string) => (head ? `${head} ${w}` : w);
  if (words.length <= 4 && last.length >= 4) {
    // "-i" adjectives from places: izraeli -> Izrael, budapesti -> Budapest, amerikai -> Amerika.
    if (/^[a-záéíóöőúüű]{4,}i$/.test(last)) out.push(join(cap(last.slice(0, -1))));
    for (const s of SUFFIXES) {
      if (last.toLocaleLowerCase("hu").endsWith(s) && last.length - s.length >= 3) {
        let stem = last.slice(0, -s.length);
        // Lengthened stem vowels: Európát -> Európa, Brüsszelé -> Brüsszel, Fideszé -> Fidesz.
        stem = stem.replace(/á$/, "a").replace(/é$/, "e");
        out.push(join(stem));
      }
    }
  }
  return [...new Set(out.map((c) => c.trim()).filter((c) => c.length >= 2))].slice(0, 4);
}

const fold = (s: string) =>
  s
    .toLocaleLowerCase("hu")
    .replace(/\s*\(.*?\)\s*/g, " ")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * How well a Wikipedia title fits a candidate: 2 = the same (ignoring case and a "(…)" qualifier),
 * 1 = the title contains every word of the candidate as a whole word (a surname finds the full name),
 * 0 = no fit. Anything else is a different topic and is never shown.
 */
export function fit(title: string, candidate: string): 0 | 1 | 2 {
  const t = fold(title);
  const c = fold(candidate);
  if (!c) return 0;
  if (t === c) return 2;
  const words = t.split(" ");
  const cw = c.split(" ");
  // A partial fit must stay close to the selection: "Eisenkot" may find "Gadi Eisenkot", but not a list or a long title.
  if (words.length > cw.length + 2) return 0;
  return cw.every((w) => words.includes(w)) ? 1 : 0;
}

type Fetch = typeof fetch;

async function getJson(url: string, fetchImpl: Fetch, signal?: AbortSignal) {
  const res = await fetchImpl(url, { signal, headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function searchTitles(lang: string, q: string, fetchImpl: Fetch, signal?: AbortSignal): Promise<string[]> {
  const url =
    `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&format=json&formatversion=2&origin=*` +
    `&srnamespace=0&srlimit=8&srprop=&srsearch=${encodeURIComponent(q)}`;
  const data = await getJson(url, fetchImpl, signal);
  return (data?.query?.search ?? []).map((r: { title: string }) => r.title);
}

const SENTENCES = /[^.!?]+[.!?]+(?=\s|$)/g;

/** The first sentences of an extract, at most ~340 characters. */
export function shorten(extract: string, max = 340): string {
  const text = extract.replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  let out = "";
  for (const s of text.match(SENTENCES) ?? []) {
    if ((out + s).length > max) break;
    out += s;
  }
  return (out || text.slice(0, max - 1).replace(/\s\S*$/, "") + "…").trim();
}

type Found = WikiSummary & { wikidataId?: string };

async function summary(lang: "hu" | "en", title: string, fetchImpl: Fetch, signal?: AbortSignal): Promise<Found | null> {
  const data = await getJson(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`, fetchImpl, signal);
  if (!data || data.type === "disambiguation" || typeof data.extract !== "string" || data.extract.length < 20) return null;
  return {
    lang,
    title: data.title ?? title,
    kind: "other",
    facts: [],
    wikidataId: typeof data.wikibase_item === "string" ? data.wikibase_item : undefined,
    description: typeof data.description === "string" ? data.description : undefined,
    extract: shorten(data.extract),
    url: data.content_urls?.desktop?.page ?? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
    thumbnail: data.thumbnail?.source ? { src: data.thumbnail.source, width: data.thumbnail.width, height: data.thumbnail.height } : undefined,
  };
}

/**
 * Finds the Wikipedia article for a selection, or null. Exact title matches (for any candidate) beat
 * partial ones; disambiguation pages are skipped. Never throws; times out after 8 seconds.
 */
export async function lookupWikipedia(selection: string, { fetchImpl = fetch }: { fetchImpl?: Fetch } = {}): Promise<WikiSummary | null> {
  const cands = candidates(selection);
  if (cands.length === 0 || selection.length > 80) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  const finish = async ({ wikidataId, ...found }: Found): Promise<WikiSummary> =>
    wikidataId ? withWikidata(found, wikidataId, fetchImpl, ctrl.signal).catch(() => found) : found;
  try {
    for (const lang of LANGS) {
      // The selection as a title first: page/summary follows redirects ("Fidesz" -> its article).
      if (/^\p{Lu}/u.test(cands[0]) || cands[0].includes(" ")) {
        const direct = await summary(lang, cands[0], fetchImpl, ctrl.signal).catch(() => null);
        if (direct) return finish(direct);
      }
      // One search per language: the candidates joined with OR (CirrusSearch syntax), to stay gentle on the API.
      const query = cands.map((c) => (c.includes(" ") ? `"${c}"` : c)).join(" OR ");
      const titles = await searchTitles(lang, query, fetchImpl, ctrl.signal).catch(() => [] as string[]);
      const ranked: { title: string; score: number }[] = [];
      titles.forEach((title, ti) =>
        cands.forEach((c, ci) => {
          const f = fit(title, c);
          // Exact fit first, then the most literal candidate, then the search engine's own order.
          if (f) ranked.push({ title, score: f * 100 - ci * 10 - ti });
        }),
      );
      ranked.sort((a, b) => b.score - a.score);
      const tried = new Set<string>();
      for (const { title } of ranked) {
        if (tried.has(title) || tried.size >= 3) continue;
        tried.add(title);
        const s = await summary(lang, title, fetchImpl, ctrl.signal).catch(() => null);
        if (s) return finish(s);
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Wikidata: the infobox for people and organisations ----------

type Claim = {
  mainsnak?: { datavalue?: { value?: unknown } };
  qualifiers?: Record<string, { datavalue?: { value?: { time?: string } } }[]>;
  rank?: string;
};
type Entity = {
  claims?: Record<string, Claim[]>;
  labels?: Record<string, { value: string }>;
  descriptions?: Record<string, { value: string }>;
};

const WIKIDATA = "https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&languages=hu|en";
const PARTY = "Q7278";

const label = (e?: Entity) => e?.labels?.hu?.value ?? e?.labels?.en?.value;
const idOf = (c: Claim) => (c.mainsnak?.datavalue?.value as { id?: string } | undefined)?.id;
const qualTime = (c: Claim, p: string) => c.qualifiers?.[p]?.[0]?.datavalue?.value?.time ?? "";
const usable = (cs: Claim[] = []) => cs.filter((c) => c.rank !== "deprecated" && c.mainsnak?.datavalue);
/** Statements still valid (no end date) first, then the most recently started or ended. */
const current = (cs: Claim[] = []) =>
  usable(cs).sort(
    (a, b) =>
      Number(!qualTime(a, "P582")) * -1 - Number(!qualTime(b, "P582")) * -1 ||
      (qualTime(b, "P582") || qualTime(b, "P580")).localeCompare(qualTime(a, "P582") || qualTime(a, "P580")),
  );
const ongoing = (cs: Claim[] = []) => current(cs).filter((c) => !qualTime(c, "P582"));

const MONTHS = ["január", "február", "március", "április", "május", "június", "július", "augusztus", "szeptember", "október", "november", "december"];

/** Wikidata time ("+1960-01-19T00:00:00Z", precision 9-11) in Hungarian: "1960. január 19.". */
export function huDate(v: { time?: string; precision?: number } | undefined): string {
  const m = v?.time?.match(/^\+?(-?\d{1,4})-(\d\d)-(\d\d)/);
  if (!m) return "";
  const [, y, mo, d] = m;
  const p = v?.precision ?? 11;
  if (p <= 9 || mo === "00") return `${Number(y)}`;
  if (p === 10 || d === "00") return `${Number(y)}. ${MONTHS[Number(mo) - 1]}`;
  return `${Number(y)}. ${MONTHS[Number(mo) - 1]} ${Number(d)}.`;
}

async function entities(ids: string[], props: string, fetchImpl: Fetch, signal?: AbortSignal): Promise<Record<string, Entity>> {
  if (ids.length === 0) return {};
  const data = await getJson(`${WIKIDATA}&props=${props}&ids=${ids.slice(0, 50).join("|")}`, fetchImpl, signal);
  return data?.entities ?? {};
}

/** Adds the Hungarian name, kind and infobox rows from Wikidata. Two small requests; never throws past the caller's catch. */
async function withWikidata(s: WikiSummary, qid: string, fetchImpl: Fetch, signal?: AbortSignal): Promise<WikiSummary> {
  const main = (await entities([qid], "claims|labels|descriptions", fetchImpl, signal))[qid];
  const claims = main?.claims ?? {};
  const types = usable(claims.P31).map(idOf).filter(Boolean) as string[];
  const person = types.includes("Q5");
  const org = !person && !claims.P625 && (types.includes(PARTY) || Boolean(claims.P159 || claims.P488 || claims.P112));
  const name = label(main);
  const out: WikiSummary = {
    ...s,
    // Hungarian name and description when the article itself is English.
    title: s.lang === "en" && main?.labels?.hu ? main.labels.hu.value : s.title,
    description: s.lang === "en" ? (main?.descriptions?.hu?.value ?? s.description) : (s.description ?? main?.descriptions?.hu?.value),
    kind: person ? "person" : org ? "org" : "other",
  };
  if (!person && !org) return out;

  const pick = {
    occupation: usable(claims.P106).slice(0, 3),
    positions: (ongoing(claims.P39).length ? ongoing(claims.P39) : current(claims.P39)).slice(0, 2),
    party: current(claims.P102).slice(0, 1),
    birthPlace: usable(claims.P19).slice(0, 1),
    type: usable(claims.P31).slice(0, 2),
    seat: usable(claims.P159).slice(0, 1),
    leader: (ongoing(claims.P488).length ? ongoing(claims.P488) : current(claims.P488)).slice(0, 1),
  };
  const ids = [...new Set(Object.values(pick).flat().map(idOf).filter(Boolean) as string[])];
  const labels = await entities(ids, "labels", fetchImpl, signal);
  const names = (cs: Claim[]) => cs.map((c) => label(labels[idOf(c)!])).filter(Boolean).join(", ");
  const row = (l: string, v: string) => (v ? [{ label: l, value: v }] : []);

  if (person) {
    const born = [huDate(usable(claims.P569)[0]?.mainsnak?.datavalue?.value as { time?: string; precision?: number }), names(pick.birthPlace)]
      .filter(Boolean)
      .join(", ");
    const positions = pick.positions
      .map((c) => {
        const l = label(labels[idOf(c)!]);
        const end = qualTime(c, "P582");
        return l && end ? `${l} (${huDate({ time: end, precision: 9 })}-ig)` : l;
      })
      .filter(Boolean)
      .join("; ");
    out.facts = [
      ...row("Foglalkozás", names(pick.occupation)),
      ...row(ongoing(claims.P39).length ? "Tisztség" : "Korábbi tisztség", positions),
      ...row("Párt", names(pick.party)),
      ...row("Született", born),
    ];
  } else {
    out.facts = [
      ...row("Típus", names(pick.type)),
      ...row("Alapítva", huDate({ ...(usable(claims.P571)[0]?.mainsnak?.datavalue?.value as { time?: string }), precision: 9 })),
      ...row("Székhely", names(pick.seat)),
      ...row("Vezető", names(pick.leader)),
    ];
  }
  if (!out.thumbnail) {
    const file = usable(claims.P18)[0]?.mainsnak?.datavalue?.value;
    if (typeof file === "string") {
      out.thumbnail = { src: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=240`, width: 240, height: 300 };
    }
  }
  void name;
  return out;
}
