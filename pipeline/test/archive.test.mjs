import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { archiveFeed, dayOf, listDays, mergeStory, readDay, retagArchive } from "../src/archive.mjs";
import { compilePeople, loadPeople, mentions, nameRegex } from "../src/people.mjs";

const PEOPLE = [
  { slug: "magyar-peter", names: ["Magyar Péter"] },
  { slug: "bujdoso-andrea", names: ["Bujdosó Andrea"] },
  { slug: "orban-viktor", names: ["Orbán Viktor"] },
  { slug: "orban-anita", names: ["Orbán Anita"] },
];
const compiled = compilePeople(PEOPLE);

const report = (n, extra = {}) => ({ outlet: "telex", title: `Cím ${n}`, url: `https://telex.hu/${n}`, published: "2026-12-08T10:00:00Z", ...extra });
const story = (id, extra = {}) => ({
  id,
  group: "hu",
  category: "Magyarország",
  title: `Történet ${id}`,
  latest: "2026-12-08T10:00:00Z",
  firstSeen: "2026-12-08T09:00:00Z",
  reports: [report(id)],
  ...extra,
});
const ai = (generatedAt, body = ["Magyar Péter nyilatkozott."]) => ({ v: 5, category: "Magyarország", headline: "H", lede: "L", body, terms: [], model: "m", generatedAt, basedOn: 1 });

const tmp = () => mkdtempSync(join(tmpdir(), "p360-archive-"));

test("names match in base form and with Hungarian endings, never on the surname alone", () => {
  const re = nameRegex("Magyar Péter");
  for (const t of ["Magyar Péter szerint", "Magyar Pétert", "Magyar Péterhez fordult", "(Magyar Péter)"]) assert.ok(re.test(t), t);
  for (const t of ["magyar péter", "Magyar Pétervásáron", "a magyar kormány", "Magyar"]) assert.ok(!re.test(t), t);
  assert.ok(nameRegex("Bujdosó Andrea").test("Bujdosó Andreát választották"));
  assert.deepEqual(mentions(["Orbán Viktorral és Orbán Anitával tárgyalt"], compiled), ["orban-viktor", "orban-anita"]);
  assert.deepEqual(mentions(["Orbán szerint"], compiled), []);
});

test("archiveFeed stores each story once per day file and tags the people it names", () => {
  const dir = tmp();
  try {
    const doc = { stories: [story("a", { ai: ai("2026-12-08T10:00:00Z") }), story("b", { title: "Orbán Viktor beszédet mondott" })] };
    assert.deepEqual(archiveFeed(doc, { dir, people: PEOPLE }), ["2026-12-08"]);
    const day = readDay(dir, "2026-12-08");
    assert.deepEqual(day.stories.map((s) => s.id), ["a", "b"]);
    assert.deepEqual(day.stories[0].people, ["magyar-peter"]);
    assert.deepEqual(day.stories[1].people, ["orban-viktor"]);
    assert.ok(!("lead" in day.stories[0].reports[0]));
    // The same run again changes nothing, byte for byte.
    const before = readFileSync(join(dir, "2026-12", "2026-12-08.json"), "utf8");
    assert.deepEqual(archiveFeed(doc, { dir, people: PEOPLE }), []);
    assert.equal(readFileSync(join(dir, "2026-12", "2026-12-08.json"), "utf8"), before);
    assert.deepEqual(listDays(dir), ["2026-12-08"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an archived write-up is kept when the story later appears without one, and replaced only by a rewrite", () => {
  const dir = tmp();
  try {
    archiveFeed({ stories: [story("a", { ai: ai("2026-12-08T10:00:00Z") })] }, { dir, people: PEOPLE });
    assert.deepEqual(archiveFeed({ stories: [story("a")] }, { dir, people: PEOPLE }), []);
    assert.equal(readDay(dir, "2026-12-08").stories[0].ai.generatedAt, "2026-12-08T10:00:00Z");
    archiveFeed({ stories: [story("a", { ai: ai("2026-12-08T12:00:00Z", ["Bujdosó Andrea szólalt fel."]) })] }, { dir, people: PEOPLE });
    const s = readDay(dir, "2026-12-08").stories[0];
    assert.equal(s.ai.generatedAt, "2026-12-08T12:00:00Z");
    assert.deepEqual(s.people, ["bujdoso-andrea"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("new outlets reporting an archived story are appended; nothing is ever removed", () => {
  const old = { ...story("a"), people: [] };
  assert.equal(mergeStory(old, story("a"), compiled), null);
  const grown = mergeStory(old, story("a", { latest: "2026-12-08T15:00:00Z", reports: [report("x", { title: "Magyar Péter válaszolt" })] }), compiled);
  assert.deepEqual(grown.reports.map((r) => r.url), ["https://telex.hu/a", "https://telex.hu/x"]);
  assert.equal(grown.latest, "2026-12-08T15:00:00Z");
  assert.deepEqual(grown.people, ["magyar-peter"]);
});

test("a story stays in the day it was first seen, also when it is still in the feed the next day", () => {
  const dir = tmp();
  try {
    archiveFeed({ stories: [story("a")] }, { dir, people: PEOPLE });
    archiveFeed({ stories: [story("a", { firstSeen: undefined, latest: "2026-12-09T02:00:00Z", reports: [report("a"), report("y")] })] }, { dir, people: PEOPLE });
    assert.deepEqual(listDays(dir), ["2026-12-08"]);
    assert.equal(readDay(dir, "2026-12-08").stories[0].reports.length, 2);
    assert.equal(dayOf({ latest: "2026-12-09T02:00:00Z" }), "2026-12-09");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("retagArchive updates tags after the people list changes", () => {
  const dir = tmp();
  try {
    archiveFeed({ stories: [story("a", { title: "Orbán Anita Brüsszelben" })] }, { dir, people: [] });
    assert.deepEqual(readDay(dir, "2026-12-08").stories[0].people, []);
    assert.deepEqual(retagArchive(dir, { people: PEOPLE }), ["2026-12-08"]);
    assert.deepEqual(readDay(dir, "2026-12-08").stories[0].people, ["orban-anita"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the real people index loads and every entry has a slug and a name", () => {
  const people = loadPeople();
  assert.ok(people.length >= 15);
  for (const p of people) assert.ok(p.slug && p.names[0]);
  assert.equal(new Set(people.map((p) => p.slug)).size, people.length);
});
