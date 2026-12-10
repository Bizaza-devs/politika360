// Refreshes the politician pages' base facts (not part of the 30-minute job; run by hand or weekly):
//   1. For every person in content/politicians/index.json, reads Wikidata (via the Hungarian Wikipedia title):
//      birth date and place, current party, positions held (with start/end), and the photo with its Commons
//      licence and author. Writes them into content/politicians/<slug>.json under "facts" and "photo", keeping the
//      hand-checked "timeline" untouched.
//   2. Re-tags the news archive (data/archive) with the current people list, so new or renamed people get their
//      "Cikkek róla" lists. The web build reads the tags; nothing else needs updating.
//   3. Prints how often each person appears in the archive (the minister part of the list follows coverage).
// Usage (from pipeline/): node scripts/refresh-politicians.mjs [--only <slug>]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { listDays, readDay, retagArchive } from "../src/archive.mjs";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dir = join(repo, "content", "politicians");
const archiveDir = join(repo, "data", "archive");
const index = JSON.parse(readFileSync(join(dir, "index.json"), "utf8"));
const UA = { "User-Agent": "politika360-politicians/1.0 (https://github.com/Bizaza-devs/politika360)" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);

async function getJson(url, params) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(`${url}?${new URLSearchParams({ format: "json", ...params })}`, { headers: UA });
    if (r.status === 429 || r.status >= 500) {
      await sleep(5000 * (i + 1));
      continue;
    }
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return r.json();
  }
  throw new Error(`${url}: rate limited`);
}

const WD = "https://www.wikidata.org/w/api.php";
const COMMONS = "https://commons.wikimedia.org/w/api.php";

async function entities(params) {
  const j = await getJson(WD, { action: "wbgetentities", languages: "hu|en", ...params });
  return Object.values(j.entities ?? {}).filter((e) => !("missing" in e));
}

const claimsOf = (e, p) => (e.claims?.[p] ?? []).filter((c) => c.rank !== "deprecated" && c.mainsnak.snaktype === "value");
const itemId = (c) => c.mainsnak.datavalue.value.id;
const time = (v) => {
  if (!v) return null;
  const { time: t, precision } = v.datavalue?.value ?? v;
  const m = /^\+?(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (!m) return null;
  return precision >= 11 ? `${m[1]}-${m[2]}-${m[3]}` : precision === 10 ? `${m[1]}-${m[2]}` : m[1];
};
const qual = (c, p) => c.qualifiers?.[p]?.find((q) => q.snaktype === "value");
const label = (labels, id) => labels.get(id) ?? id;

const stripHtml = (s) => String(s ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

async function photo(file) {
  const j = await getJson(COMMONS, { action: "query", titles: `File:${file}`, prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "480" });
  const info = Object.values(j.query?.pages ?? {})[0]?.imageinfo?.[0];
  if (!info) return null;
  const md = info.extmetadata ?? {};
  const licence = stripHtml(md.LicenseShortName?.value);
  // Only freely licensed photos are shown, always with author and licence.
  if (!licence || !/CC|Public domain|PD/i.test(licence)) return null;
  return {
    src: info.thumburl ?? info.url,
    width: info.thumbwidth,
    height: info.thumbheight,
    page: info.descriptionurl,
    author: stripHtml(md.Artist?.value) || "ismeretlen",
    licence,
    licenceUrl: md.LicenseUrl?.value ?? null,
  };
}

async function refresh(person) {
  const [e] = await entities({ sites: "huwiki", titles: person.wiki, props: "claims|labels|descriptions|sitelinks/urls" });
  if (!e) {
    console.warn(`refresh: ${person.slug}: no Wikidata item for huwiki "${person.wiki}"`);
    return null;
  }
  const refIds = new Set();
  for (const p of ["P19", "P102", "P39"]) for (const c of claimsOf(e, p)) refIds.add(itemId(c));
  for (const c of claimsOf(e, "P39")) {
    const of = qual(c, "P642") ?? qual(c, "P1001");
    if (of?.datavalue?.value?.id) refIds.add(of.datavalue.value.id);
  }
  const labels = new Map();
  const ids = [...refIds];
  for (let i = 0; i < ids.length; i += 45) {
    for (const x of await entities({ ids: ids.slice(i, i + 45).join("|"), props: "labels" })) {
      labels.set(x.id, x.labels?.hu?.value ?? x.labels?.en?.value ?? x.id);
    }
  }
  const born = time(claimsOf(e, "P569")[0]?.mainsnak);
  const birthPlace = claimsOf(e, "P19")[0] ? label(labels, itemId(claimsOf(e, "P19")[0])) : null;
  const parties = claimsOf(e, "P102").map((c) => ({
    name: label(labels, itemId(c)),
    since: time(qual(c, "P580")),
    until: time(qual(c, "P582")),
  }));
  const positions = claimsOf(e, "P39")
    .map((c) => ({
      title: label(labels, itemId(c)),
      since: time(qual(c, "P580")),
      until: time(qual(c, "P582")),
    }))
    .filter((p) => p.since || p.until)
    // Wikidata sometimes has a typo'd range (e.g. 2024 -> 2006); such a line is dropped rather than shown.
    .filter((p) => !p.since || !p.until || String(p.until) >= String(p.since).slice(0, String(p.until).length))
    .sort((a, b) => String(b.since ?? "").localeCompare(String(a.since ?? "")));
  const image = claimsOf(e, "P18")[0]?.mainsnak.datavalue.value;
  const huTitle = e.sitelinks?.huwiki?.title ?? person.wiki;
  return {
    qid: e.id,
    description: e.descriptions?.hu?.value ?? null,
    wikipedia: `https://hu.wikipedia.org/wiki/${encodeURIComponent(huTitle.replace(/ /g, "_"))}`,
    facts: {
      born,
      birthPlace,
      parties,
      positions,
      source: { publisher: "Wikidata", title: `${e.labels?.hu?.value ?? person.name} (${e.id})`, url: `https://www.wikidata.org/wiki/${e.id}` },
      verifiedAt: today,
    },
    photo: image ? await photo(image) : null,
  };
}

const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
for (const person of index.people) {
  if (only && person.slug !== only) continue;
  const file = join(dir, `${person.slug}.json`);
  const prev = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  let data;
  try {
    data = await refresh(person);
  } catch (err) {
    console.warn(`refresh: ${person.slug}: ${err.message}; keeping the earlier facts`);
  }
  const next = {
    slug: person.slug,
    name: person.name,
    ...prev,
    ...(data ?? {}),
    timeline: prev.timeline ?? [],
  };
  writeFileSync(file, JSON.stringify(next, null, 2) + "\n");
  console.log(`refresh: ${person.slug}: ${data ? `${data.qid}, ${data.facts.positions.length} positions, photo ${data.photo ? "yes" : "no"}` : "unchanged"}`);
  await sleep(800);
}

const changed = retagArchive(archiveDir);
const counts = new Map(index.people.map((p) => [p.slug, 0]));
for (const d of listDays(archiveDir)) for (const s of readDay(archiveDir, d).stories) for (const p of s.people ?? []) counts.set(p, (counts.get(p) ?? 0) + 1);
console.log(`refresh: archive re-tagged (${changed.length} days changed). Mentions: ${[...counts].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ")}`);
