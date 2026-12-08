// Verified background for a story: short Wikipedia summaries of the people, places and institutions the
// sources name, and our own hand-written explanations (content/explain). The write-up may use these, and
// only these, for its separate "Háttér" section, each sentence citing the item it came from.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const UA = "Politika360-pipeline/1.0 (https://github.com/Bizaza-devs/politika360)";

// Hungarian case endings and the "-i" adjective ending, longest first, to turn "Rétvári Bencét" into "Rétvári Bence"
// or "brüsszeli" into "Brüsszel". Only the last word of a name is inflected.
const ENDINGS = ["nak", "nek", "ban", "ben", "ból", "ből", "ról", "ről", "tól", "től", "hoz", "hez", "höz", "val", "vel", "nál", "nél", "ba", "be", "ra", "re", "on", "en", "ön", "at", "et", "ot", "öt", "t", "i"];
const STOP = new Set(["A", "Az", "Egy", "Ez", "Ezt", "Itt", "Ma", "Hogy", "Mit", "Mi", "Ki", "Kik", "Nem", "Is", "És", "De", "The", "This", "In", "On", "For", "With", "After", "Before"]);

// A capitalised word before one of these is a street or square name ("Szőlő utcai ügy"), not a topic of its own.
const PLACE_SUFFIX = /^\s+(utca|utcai|út|úti|tér|téri|körút|körúti|sétány|rakpart)\b/u;

/**
 * Proper-name candidates from the sources' headlines and leads, most frequent first. The first word of a
 * sentence is capitalised anyway: a lone word there does not count, and a longer run there ("Felfüggesztették
 * Pócs János", but also "Orbán Viktor") counts both as written and without its first word.
 */
export function nameCandidates(texts, max = 6) {
  const count = new Map();
  for (const t of texts) {
    for (const m of t.matchAll(/\p{Lu}[\p{L}'-]+(?:\s+\p{Lu}[\p{L}'-]+){0,3}/gu)) {
      if (PLACE_SUFFIX.test(t.slice(m.index + m[0].length))) continue;
      const all = m[0].split(/\s+/).filter((w) => !STOP.has(w));
      const atStart = m.index === 0 || /[.!?:„"(–-]\s*$/.test(t.slice(0, m.index));
      const variants = atStart ? [all.length > 1 ? all : [], all.length > 2 ? all.slice(1) : []] : [all];
      for (const words of variants) {
        const name = words.join(" ");
        if (!words.length || name.length < 4) continue;
        count.set(name, (count.get(name) ?? 0) + (words.length > 1 ? 2 : 1));
      }
    }
  }
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([n]) => n)
    .slice(0, max);
}

/** The name as written plus forms with the last word's case ending removed. */
export function baseForms(name) {
  const words = name.split(" ");
  const last = words.at(-1);
  const out = [name];
  for (const e of ENDINGS) {
    if (last.length - e.length < 3 || !last.endsWith(e)) continue;
    let stem = last.slice(0, -e.length);
    // Lengthened vowels before an ending: Bencé-t -> Bence, Brüsszel-i stays.
    stem = stem.replace(/á$/, "a").replace(/é$/, "e");
    out.push([...words.slice(0, -1), stem].join(" "));
  }
  return [...new Set(out)];
}

/** hu.wikipedia REST summary for an exact title (redirects followed), or null. Never throws. */
export async function wikiSummary(title, fetchImpl = fetch) {
  const url = `https://hu.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`;
  try {
    const res = await fetchImpl(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const d = await res.json();
    if (d.type !== "standard" || typeof d.extract !== "string" || d.extract.length < 40) return null;
    // A first name or surname on its own finds an article about the name itself, never about the person.
    if (/^[^.]*(férfinév|női név|keresztnév|családnév|vezetéknév)/u.test(d.extract)) return null;
    return {
      kind: "wikipedia",
      title: d.title,
      text: d.extract.replace(/\s+/g, " ").trim().slice(0, 600),
      url: d.content_urls?.desktop?.page ?? `https://hu.wikipedia.org/wiki/${encodeURIComponent(d.title)}`,
    };
  } catch {
    return null;
  }
}

// Case endings a term may carry in the text ("katát", "költségvetésről"). A short term must end there, so
// "kata" does not match "Katalin"; a long one may be followed by anything.
// A final a/e lengthens before an ending: "kata" -> "katát".
const SUFFIX = "(?:t|s|sal|sel|val|vel|ról|ről|ra|re|ba|be|ban|ben|ból|ből|nak|nek|hoz|hez|höz|on|en|ön|n|k|i)?(?!\\p{L})";
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const aliasRe = (a) => {
  const stem = /[ae]$/.test(a) ? `${escRe(a.slice(0, -1))}[${a.at(-1)}${a.endsWith("a") ? "á" : "é"}]` : escRe(a);
  return new RegExp(`(^|[^\\p{L}])${stem}${a.length >= 8 ? "" : SUFFIX}`, "u");
};

let explainCache = null;
/** Our hand-written explanations (content/explain/*.json): term, aliases and short text. */
export function loadExplains(dir = join(here, "..", "..", "content", "explain")) {
  if (explainCache) return explainCache;
  try {
    explainCache = readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")))
      .filter((e) => e.term && e.short)
      .map((e) => ({ id: e.id, term: e.term, aliases: [e.term, ...(e.aliases ?? [])].map((a) => a.toLocaleLowerCase("hu")), short: e.short }));
  } catch {
    explainCache = [];
  }
  return explainCache;
}

/**
 * Background items for one story: up to `maxWiki` Wikipedia summaries and up to 2 of our explanations whose
 * term appears in the sources. `cache` is shared across a run so a name is looked up once.
 */
export async function gatherBackground(texts, { fetchImpl = fetch, cache = new Map(), maxWiki = 3, explains = loadExplains() } = {}) {
  const items = [];
  const seen = new Set();
  for (const name of nameCandidates(texts)) {
    if (items.length >= maxWiki) break;
    // "Bence" after "Rétvári Bence" is the same person.
    if (items.some((i) => ` ${i.title} `.includes(` ${name} `))) continue;
    for (const form of baseForms(name)) {
      if (!cache.has(form)) cache.set(form, await wikiSummary(form, fetchImpl));
      const hit = cache.get(form);
      if (hit && !seen.has(hit.title)) {
        seen.add(hit.title);
        items.push(hit);
        break;
      }
      if (hit) break;
    }
  }
  const lower = texts.join("\n").toLocaleLowerCase("hu");
  for (const e of explains) {
    if (items.filter((i) => i.kind === "explain").length >= 2) break;
    if (e.aliases.some((a) => a.length >= 4 && aliasRe(a).test(lower))) {
      items.push({ kind: "explain", title: e.term, text: e.short, explainId: e.id });
    }
  }
  return items;
}
