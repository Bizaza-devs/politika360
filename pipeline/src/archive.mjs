// News archive: every story that ever appeared in data/articles.json, kept after it leaves the 48-hour window.
//
// Files: data/archive/YYYY-MM/YYYY-MM-DD.json, one per day of the story's first sighting (Budapest days are not
// used: UTC keeps it simple and stable), one story per line, so files stay small and diffs short.
// A story is stored once (by id). Once archived it changes only when the pipeline itself changed the story:
// a new write-up (ai.generatedAt differs) or new outlets reporting it. Nothing is ever deleted, and an archived
// write-up is never replaced by "no write-up". Each entry is tagged with the politicians it names (`people`,
// slugs of content/politicians/index.json), so the politician pages can list "Cikkek róla".
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { compilePeople, loadPeople, mentions, storyTexts } from "./people.mjs";

export const ARCHIVE_VERSION = 1;

/** "2026-12-09" for a story: the UTC day it was first seen (stable across runs), else its latest report's day. */
export const dayOf = (s) => String(s.firstSeen ?? s.latest ?? "").slice(0, 10);

const shift = (day, d) => new Date(Date.parse(`${day}T00:00:00Z`) + d * 864e5).toISOString().slice(0, 10);

/** The file of one day, relative to the archive folder. */
export const dayFile = (day) => join(day.slice(0, 7), `${day}.json`);

export function readDay(dir, day) {
  const p = join(dir, dayFile(day));
  if (!existsSync(p)) return { version: ARCHIVE_VERSION, day, stories: [] };
  return JSON.parse(readFileSync(p, "utf8"));
}

/** Every archived day, oldest first. */
export function listDays(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((m) => /^\d{4}-\d{2}$/.test(m))
    .flatMap((m) => readdirSync(join(dir, m)).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map((f) => f.slice(0, 10)))
    .sort();
}

/** One story per line, so a run that adds three stories is a three-line diff. */
export function serializeDay(doc) {
  const lines = doc.stories.map((s) => JSON.stringify(s));
  return `{"version":${doc.version},"day":${JSON.stringify(doc.day)},"stories":[\n${lines.join(",\n")}\n]}\n`;
}

function writeDay(dir, doc) {
  const p = join(dir, dayFile(doc.day));
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, serializeDay(doc));
}

const entry = (s, compiled) => {
  const { id, group, category, title, latest, firstSeen, reports, ai } = s;
  return {
    id,
    group,
    category,
    title,
    latest,
    firstSeen: firstSeen ?? latest,
    reports: (reports ?? []).map(({ outlet, title, url, published, author }) => ({ outlet, title, url, published, ...(author ? { author } : {}) })),
    people: mentions(storyTexts(s), compiled),
    ...(ai ? { ai } : {}),
  };
};

/**
 * Folds one incoming (public) story into its archived version. Returns the new entry, or null when nothing the
 * pipeline controls has changed (then the archived entry stays byte-for-byte the same).
 */
export function mergeStory(old, incoming, compiled) {
  const rewritten = incoming.ai && incoming.ai.generatedAt !== old.ai?.generatedAt;
  const known = new Set(old.reports.map((r) => r.url));
  const added = (incoming.reports ?? []).filter((r) => !known.has(r.url));
  if (!rewritten && !added.length) return null;
  const fresh = entry(incoming, compiled);
  const reports = [...old.reports, ...fresh.reports.filter((r) => !known.has(r.url))];
  const merged = {
    ...old,
    ...(rewritten ? { title: fresh.title, category: fresh.category, ai: fresh.ai } : {}),
    latest: [old.latest, fresh.latest].sort().at(-1),
    reports,
  };
  merged.people = mentions(storyTexts(merged), compiled);
  return merged;
}

/**
 * Archives the stories of one pipeline run. `doc` is what run.mjs writes to articles.json.
 * Returns the days whose files were (re)written; an empty list means the archive did not change.
 */
export function archiveFeed(doc, { dir, people = loadPeople(), write = true } = {}) {
  const compiled = compilePeople(people);
  const days = new Map(); // day -> { doc, dirty }
  const get = (d) => {
    if (!days.has(d)) days.set(d, { doc: readDay(dir, d), dirty: false });
    return days.get(d);
  };
  for (const s of doc.stories ?? []) {
    const m = dayOf(s);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(m)) continue;
    // The same id can only sit in its own day or, if firstSeen was missing earlier, a neighbouring one.
    let home = null;
    let at = -1;
    for (const cand of [m, shift(m, -1), shift(m, 1)]) {
      const box = get(cand);
      at = box.doc.stories.findIndex((x) => x.id === s.id);
      if (at >= 0) {
        home = box;
        break;
      }
    }
    if (!home) {
      const box = get(m);
      box.doc.stories.push(entry(s, compiled));
      box.dirty = true;
      continue;
    }
    const merged = mergeStory(home.doc.stories[at], s, compiled);
    if (merged) {
      home.doc.stories[at] = merged;
      home.dirty = true;
    }
  }
  const changed = [];
  for (const [m, box] of days) {
    if (!box.dirty) continue;
    box.doc.stories.sort((a, b) => (a.firstSeen < b.firstSeen ? -1 : a.firstSeen > b.firstSeen ? 1 : a.id < b.id ? -1 : 1));
    if (write) writeDay(dir, box.doc);
    changed.push(m);
  }
  return changed.sort();
}

/** Re-tags every archived story with the current people list (used by the refresh script). Returns changed days. */
export function retagArchive(dir, { people = loadPeople() } = {}) {
  const compiled = compilePeople(people);
  const changed = [];
  for (const m of listDays(dir)) {
    const d = readDay(dir, m);
    let dirty = false;
    for (const s of d.stories) {
      const tags = mentions(storyTexts(s), compiled);
      if (JSON.stringify(tags) !== JSON.stringify(s.people ?? [])) {
        s.people = tags;
        dirty = true;
      }
    }
    if (dirty) {
      writeDay(dir, d);
      changed.push(m);
    }
  }
  return changed;
}
