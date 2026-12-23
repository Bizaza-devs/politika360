// Fetching and parsing the outlets' public RSS/Atom feeds, plus the "is this political?" filter.
import { XMLParser } from "fast-xml-parser";
import { OUTLETS } from "./outlets.mjs";

export const USER_AGENT = "Politika360-pipeline/2.0 (+https://github.com/Bizaza-devs/politika360)";

const parser = new XMLParser({ ignoreAttributes: false, textNodeName: "#text", cdataPropName: false });
const text = (v) => (v == null ? "" : typeof v === "object" ? String(v["#text"] ?? "") : String(v)).trim();

/** Strips tags and the common HTML entities, collapses whitespace. */
export const decode = (s) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&[lr]dquo;/g, '"')
    .replace(/&hellip;/g, "…")
    .replace(/\s+/g, " ")
    .trim();

// Not a person: news agencies, desk names and the outlets themselves.
const NOT_A_NAME = new Set(
  ["now", "earlier", "staff", "agencies", "and agencies", "reuters", "ap", "afp", "associated press", "agence france-presse",
   "mti", "pa media", "guardian staff", "bbc news", "szerkesztőség", "online", ...OUTLETS.map((o) => o.name)]
    .map((n) => n.toLocaleLowerCase("hu")),
);
// A job title after the name, as the Guardian writes it: "Patrick Butler Social policy editor".
const ROLE = /\s+\p{Lu}\p{Ll}*(?:\s+\p{Ll}+)*\s+(?:editor|correspondent|reporter|writer|columnist|commentator|analyst)$/u;
// A title cut off by the feed: "Emma Graham-Harrison Chief Middle".
const ROLE_START = /\s+(?:Chief|Senior|Deputy|Political|Diplomatic|Economics|Social|Global|Foreign|Europe|Africa|Asia|Middle|US|UK)\b.*$/u;
// Lower-case words a person's name may contain ("Ludwig van Beethoven", "Ursula von der Leyen").
const PARTICLES = new Set(["van", "von", "der", "den", "de", "da", "del", "di", "la", "le", "bin", "al", "ibn", "y"]);

/** One person's name, or "" when the piece is not one (a code, a timestamp, an agency, a single lower-case word). */
function personName(piece) {
  const n = piece
    .replace(/\((?:now|earlier|later|updated?)\)/giu, "") // live blogs: "Tom Ambrose (now)"
    .replace(/\s+in\s+.*$/u, "") // "Kate Connolly in Berlin", "A reporter in southern Yemen"
    .replace(ROLE, "")
    .replace(ROLE_START, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!n || n.length > 60 || NOT_A_NAME.has(n.toLocaleLowerCase("hu"))) return "";
  if (/\d/.test(n)) return ""; // timestamps, dates
  // A name starts with a capital letter and has lower-case letters ("- BBD -", "- nms -", "HVG" do not).
  if (!/^\p{Lu}/u.test(n) || !/\p{Ll}/u.test(n)) return "";
  // Every word is capitalised ("A reporter" is a description, not a name).
  if (n.split(" ").some((w) => !/^\p{Lu}/u.test(w) && !PARTICLES.has(w))) return "";
  // A single word is only a name if it is capitalised, and agencies are already excluded.
  return n;
}

/**
 * The byline, when the feed gives one (dc:creator, RSS author, Atom author/name), as "Name, Name". An RSS author
 * is often an address like "szerk@lap.hu (Kiss Anna)": only the name is kept; a bare address is not a byline.
 * Live blogs list several people ("Tom Ambrose (now) and Yohannes Lowe (earlier)"): each is checked on its own.
 */
export function byline(it) {
  const raw = [it["dc:creator"], it.author].flat().filter(Boolean);
  const names = raw
    .map((a) => decode(text(typeof a === "object" && a.name != null ? a.name : a)))
    .map((a) => (a.includes("@") ? (a.match(/\(([^)]+)\)/)?.[1]?.trim() ?? "") : a))
    .flatMap((a) => a.split(/\s*[,;]\s*|\s+(?:and|és|&|with)\s+/u))
    .map(personName)
    .filter(Boolean);
  return [...new Set(names)].join(", ");
}

/** Parses one RSS 2.0, RSS 1.0 (RDF) or Atom document into plain items. `lead` is kept in memory only (AI input), never stored. */
export function parseFeed(xml, outletId) {
  const doc = parser.parse(xml);
  const raw = doc?.rss?.channel?.item ?? doc?.feed?.entry ?? doc?.["rdf:RDF"]?.item ?? [];
  return (Array.isArray(raw) ? raw : [raw])
    .map((it) => {
      const link = Array.isArray(it.link) ? it.link.find((l) => !l["@_rel"] || l["@_rel"] === "alternate") ?? it.link[0] : it.link;
      const date = new Date(text(it.pubDate ?? it.published ?? it.updated ?? it["dc:date"]));
      return {
        outlet: outletId,
        title: decode(text(it.title)),
        url: (text(link?.["@_href"] ?? link) || text(it.guid)).trim(),
        published: Number.isNaN(date.getTime()) ? null : date.toISOString(),
        lead: decode(text(it.description ?? it.summary)).slice(0, 500),
        ...(byline(it) ? { author: byline(it) } : {}),
      };
    })
    .filter((it) => it.title && isHttpUrl(it.url) && it.published);
}

/** True for a well-formed http(s) URL. One malformed link in a feed must not crash the whole run. */
function isHttpUrl(s) {
  try {
    return ["http:", "https:"].includes(new URL(s).protocol);
  } catch {
    return false;
  }
}

/** One polite GET per outlet per run. Never throws: a failing outlet is reported, the others go on. */
export async function fetchOutlet(outlet, { timeoutMs = 15000, fetchImpl = fetch } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(outlet.url, {
      signal: ctrl.signal,
      headers: { "user-agent": USER_AGENT, accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.1" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { ok: true, items: parseFeed(await res.text(), outlet.id) };
  } catch (e) {
    return { ok: false, error: String(e?.message ?? e), items: [] };
  } finally {
    clearTimeout(timer);
  }
}

// A headline counts as political if a keyword starts a word in its title or lead.
const POLITICS = [
  "kormány", "miniszter", "államtitkár", "országgyűlés", "parlament", "képviselő", "frakció", "ellenzék",
  "párt", "fidesz", "tisza", "mi hazánk", "momentum", "választás", "népszavazás",
  "törvény", "alaptörvény", "alkotmány", "rendelet", "közlöny", "költségvetés", "adó", "vagyonadó", "minimálbér",
  "államfő", "köztársasági elnök", "magyar péter", "orbán", "polgármester", "önkormányzat", "legfőbb ügyész",
  "európai unió", "uniós", "brüsszel", "európai bizottság", "európai parlament", "európai tanács", "von der leyen",
  "szankció", "nagykövet", "külügy", "kormányszóvivő", "kormányinfó", "interpelláció", "vétó",
];
// Short abbreviations must match as whole words ("eu" must not match "euró").
const WHOLE_WORDS = ["eu", "dk", "kdnp", "mkkp", "nato"];
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const POLITICS_RE = new RegExp(
  `(?:^|[^\\p{L}])(?:(?:${POLITICS.map(escape).join("|")})|(?:${WHOLE_WORDS.join("|")})(?!\\p{L}))`,
  "iu",
);

// Sections that are never political news, even when a keyword matches (e.g. a club's "elnök").
const OFF_TOPIC_PATH =
  /\/(sport|sports|foci|football|sztarvilag|sztar|eletmod|kultura|culture|lifeandstyle|lifestyle|tech|technology|tudomany|science|auto|gasztro|food|utazas|travel|horoszkop|film|music|books|fashion|games|tv-and-radio)\//i;

export const onTopicPath = (it) => !OFF_TOPIC_PATH.test(new URL(it.url).pathname);

/** Hungarian outlets: keep political headlines only. */
export const isPolitical = (it) => onTopicPath(it) && POLITICS_RE.test(`${it.title} ${it.lead}`);

/**
 * Whether an item belongs on the site. EU institutions' press releases are all in scope;
 * international outlets' world sections are, minus sport/culture/lifestyle sections.
 */
export const isRelevant = (it, group) => (group === "hu" ? isPolitical(it) : onTopicPath(it));

// Fallback category when there is no AI text yet (the AI picks its own).
const EU_RE = /(?:^|[^\p{L}])(?:uniós|brüsszel|európai (?:bizottság|parlament|tanács|unió)|eu(?!\p{L})|von der leyen|tagállam)/iu;
const WORLD_RE =
  /(?:^|[^\p{L}])(?:ukrajn|orosz|putyin|zelenszkij|amerikai|trump|washington|izrael|gáza|irán|kína|kínai|ensz|nato|szíri|venezuel|lengyel|német|francia|brit|szlovák|román|szerb|osztrák|horvát)/iu;

export function guessCategory(title, group) {
  if (group === "eu") return "EU";
  if (group === "world") return "Világ";
  if (EU_RE.test(title)) return "EU";
  if (WORLD_RE.test(title)) return "Világ";
  return "Magyarország";
}
