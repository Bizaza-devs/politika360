// Looks up a selection on Wikipedia, like following a link: Hungarian first, then English.
// Public APIs with CORS (no key): the Action API's full-text search (origin=*) finds the title,
// the REST page/summary endpoint gives a short extract and a thumbnail.
// Text from Wikipedia is CC BY-SA 4.0: the note always links the article and the licence.

export type WikiSummary = {
  lang: "hu" | "en";
  title: string;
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

async function summary(lang: "hu" | "en", title: string, fetchImpl: Fetch, signal?: AbortSignal): Promise<WikiSummary | null> {
  const data = await getJson(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`, fetchImpl, signal);
  if (!data || data.type === "disambiguation" || typeof data.extract !== "string" || data.extract.length < 20) return null;
  return {
    lang,
    title: data.title ?? title,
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
  try {
    for (const lang of LANGS) {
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
        if (s) return s;
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
