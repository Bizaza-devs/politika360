import "server-only";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { FeedStory } from "./types";
import { writeUp } from "./types";
import type { PeopleIndex, Period, Person } from "./people";

const root = join(process.cwd(), "src", "content");

/** A story from the news archive (data/archive, see pipeline/src/archive.mjs), tagged with the people it names. */
export type ArchivedStory = FeedStory & { people: string[] };

let archiveCache: ArchivedStory[] | null = null;

/** Every archived story, newest first. Empty when the archive was not synced in. */
export function getArchive(): ArchivedStory[] {
  if (archiveCache) return archiveCache;
  const dir = join(root, "archive");
  const out: ArchivedStory[] = [];
  if (existsSync(dir)) {
    for (const month of readdirSync(dir).filter((m) => /^\d{4}-\d{2}$/.test(m))) {
      for (const f of readdirSync(join(dir, month)).filter((f) => f.endsWith(".json"))) {
        const day = JSON.parse(readFileSync(join(dir, month, f), "utf8")) as { stories: ArchivedStory[] };
        out.push(...day.stories.map((s) => ({ ...s, group: s.group ?? "hu", category: s.category ?? "Magyarország", people: s.people ?? [] })));
      }
    }
  }
  archiveCache = out.sort((a, b) => (b.firstSeen ?? b.latest).localeCompare(a.firstSeen ?? a.latest));
  return archiveCache;
}

/** Archived stories that have a written-out page (/hir/<id>/). */
export const archivedWritten = () => getArchive().filter((s) => writeUp(s));

export function getPeopleIndex(): PeopleIndex | null {
  const p = join(root, "politicians", "index.json");
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as PeopleIndex) : null;
}

export function getPerson(slug: string): Person | null {
  const p = join(root, "politicians", `${slug}.json`);
  if (!existsSync(p)) return null;
  const doc = JSON.parse(readFileSync(p, "utf8")) as Person;
  return { ...doc, timeline: doc.timeline ?? [] };
}

/** Stories about a person, newest first: written-out ones (which have a page here) and headline clusters. */
export function storiesAbout(slug: string): ArchivedStory[] {
  return getArchive().filter((s) => s.people.includes(slug));
}

/** The period's span as ISO bounds: "2018" -> 2018-01-01 .. 2018-12-31 end of day; open end = now. */
export function periodBounds(p: Period): [string, string] {
  const start = String(p.from).length === 4 ? `${p.from}-01-01` : String(p.from).length === 7 ? `${p.from}-01` : String(p.from);
  if (p.to == null) return [start, "9999-12-31"];
  const to = String(p.to);
  const end = to.length === 4 ? `${to}-12-31` : to.length === 7 ? `${to}-31` : to;
  return [start, `${end}T23:59:59Z`];
}

/** Stories about a person first seen within the period. */
export function storiesInPeriod(slug: string, p: Period): ArchivedStory[] {
  const [a, b] = periodBounds(p);
  return storiesAbout(slug).filter((s) => {
    const t = s.firstSeen ?? s.latest;
    return t >= a && t <= b;
  });
}
