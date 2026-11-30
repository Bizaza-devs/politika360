// Fetches political headlines from Hungarian news outlets across the political spectrum,
// groups headlines that report the same story, and writes src/content/feed.json.
// Only headline, link, outlet and time are stored – never article text (copyright).
// Never fails the build: an outlet that is down is skipped and reported in the file.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { XMLParser } from "fast-xml-parser";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, "..", "src", "content", "feed.json");

// Selection rule: outlets from both sides of Hungarian politics plus centre/economic/international,
// each with a working public RSS feed (checked 2026-11-30). We do not label them politically on the site.
// Dropped on 2026-11-30: Mandiner (feed not updated since Sept 2026), Népszava (feed carries only a few opinion pieces).
export const OUTLETS = [
  { id: "telex", name: "Telex", url: "https://telex.hu/rss" },
  { id: "444", name: "444", url: "https://444.hu/feed" },
  { id: "hvg", name: "HVG", url: "https://hvg.hu/rss/itthon" },
  { id: "24hu", name: "24.hu", url: "https://24.hu/feed" },
  { id: "klubradio", name: "Klubrádió", url: "https://www.klubradio.hu/rss" },
  { id: "magyarnemzet", name: "Magyar Nemzet", url: "https://magyarnemzet.hu/feed" },
  { id: "magyarhirlap", name: "Magyar Hírlap", url: "https://www.magyarhirlap.hu/rss" },
  { id: "origo", name: "Origo", url: "https://api.origo.hu/publicapi/hu/rss/origo/articles" },
  { id: "vg", name: "Világ­gazdaság", url: "https://www.vg.hu/feed" }, // soft hyphen for narrow cells
  { id: "index", name: "Index", url: "https://index.hu/belfold/rss" },
  { id: "portfolio", name: "Portfolio", url: "https://www.portfolio.hu/rss/all.xml" },
  { id: "hang", name: "Magyar Hang", url: "https://hang.hu/feed" },
  { id: "euronews", name: "Euronews", url: "https://hu.euronews.com/rss" },
];

// A headline counts as political if it mentions one of these (lower-case, substring match).
const POLITICS = [
  "kormány", "miniszter", "államtitkár", "országgyűlés", "parlament", "képviselő", "frakció", "ellenzék",
  "párt", "fidesz", "tisza", "kdnp", "mi hazánk", "dk ", "momentum", "mkkp", "választás", "népszavazás",
  "törvény", "alaptörvény", "alkotmány", "rendelet", "közlöny", "költségvetés", "adó", "vagyonadó", "minimálbér",
  "államfő", "köztársasági elnök", "baka andrás", "magyar péter", "orbán", "polgármester", "önkormányzat",
  "európai unió", "uniós", "brüsszel", "európai bizottság", "európai parlament", "európai tanács", "von der leyen",
  "nato", "szankció", "nagykövet", "külügy", "kormányszóvivő", "kormányinfó", "interpelláció", "vétó", "eu-",
];

const STOP = new Set(
  "a az és is hogy nem meg de egy ez azt ami aki mint már még csak vagy van lesz volt lett ki mi el le fel be után előtt miatt szerint között több újabb új most".split(" "),
);

const parser = new XMLParser({ ignoreAttributes: false, textNodeName: "#text", cdataPropName: false });
const text = (v) => (v == null ? "" : typeof v === "object" ? String(v["#text"] ?? "") : String(v)).trim();
const decode = (s) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

async function fetchOutlet(o) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(o.url, {
      signal: ctrl.signal,
      headers: { "user-agent": "Politika360-feed/1.0 (+https://github.com/Bizaza-devs/politika360)" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const doc = parser.parse(await res.text());
    const raw = doc?.rss?.channel?.item ?? doc?.feed?.entry ?? [];
    const items = (Array.isArray(raw) ? raw : [raw]).map((it) => ({
      outlet: o.id,
      title: decode(text(it.title)),
      url: text(it.link?.["@_href"] ?? it.link) || text(it.guid),
      published: new Date(text(it.pubDate ?? it.published ?? it.updated ?? it["dc:date"])).toISOString(),
      desc: decode(text(it.description ?? it.summary)).slice(0, 400), // used only for filtering, never stored
    }));
    return { ok: true, items };
  } catch (e) {
    return { ok: false, error: String(e.message ?? e), items: [] };
  } finally {
    clearTimeout(t);
  }
}

const isPolitical = (it) => {
  const hay = ` ${it.title} ${it.desc} `.toLocaleLowerCase("hu");
  return POLITICS.some((k) => hay.includes(k));
};

// Crude Hungarian-friendly token set: lower-case words of 4+ letters, cut to a 6-letter stem.
const tokens = (title) =>
  new Set(
    title
      .toLocaleLowerCase("hu")
      .replace(/[^\p{L}\p{N}\s-]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !STOP.has(w))
      .map((w) => w.slice(0, 6)),
  );

const similarity = (a, b) => {
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / Math.max(1, Math.min(a.size, b.size));
};

function cluster(items) {
  const clusters = [];
  for (const it of items.sort((a, b) => a.published.localeCompare(b.published))) {
    const tk = tokens(it.title);
    let best = null;
    for (const c of clusters) {
      if (Math.abs(Date.parse(c.latest) - Date.parse(it.published)) > 36 * 3600e3) continue;
      const s = similarity(tk, c.tokens);
      if (s >= 0.5 && (!best || s > best.s)) best = { c, s };
    }
    if (best && !best.c.items.some((x) => x.outlet === it.outlet)) {
      best.c.items.push(it);
      for (const x of tk) best.c.tokens.add(x);
      if (it.published > best.c.latest) best.c.latest = it.published;
    } else if (!best) {
      clusters.push({ tokens: tk, items: [it], latest: it.published });
    }
  }
  return clusters;
}

const results = await Promise.all(OUTLETS.map(async (o) => ({ o, r: await fetchOutlet(o) })));
const since = Date.now() - 48 * 3600e3;
const all = results
  .flatMap(({ r }) => r.items)
  .filter((it) => it.title && it.url && !Number.isNaN(Date.parse(it.published)) && Date.parse(it.published) > since)
  .filter(isPolitical);

const stories = cluster(all)
  .map((c) => ({
    // Headline shown: the earliest report; the others are listed as "also reported by".
    title: c.items[0].title,
    latest: c.latest,
    reports: c.items.map(({ outlet, title, url, published }) => ({ outlet, title, url, published })),
  }))
  // Rank: how many outlets covered it, minus one point for every 8 hours of age.
  .map((s) => ({ ...s, score: s.reports.length - (Date.now() - Date.parse(s.latest)) / (8 * 3600e3) }))
  .sort((a, b) => b.score - a.score)
  .map((s) => {
    delete s.score;
    return s;
  })
  .slice(0, 60);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(
  OUT,
  JSON.stringify(
    {
      fetchedAt: new Date().toISOString(),
      outlets: OUTLETS.map(({ id, name, url }) => ({ id, name, url })),
      failed: results.filter(({ r }) => !r.ok).map(({ o, r }) => ({ id: o.id, error: r.error })),
      stories,
    },
    null,
    1,
  ),
);
console.log(
  `fetch-feeds: ${all.length} political headlines -> ${stories.length} stories; failed: ${
    results.filter(({ r }) => !r.ok).map(({ o }) => o.id).join(", ") || "none"
  }`,
);
