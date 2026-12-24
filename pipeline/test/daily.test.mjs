import { test } from "node:test";
import assert from "node:assert/strict";
import { DAILY_VERSION, dailyInputs, dayKey, needsDaily, pickDailyStories, updateDaily, validateDaily, writeDaily } from "../src/daily.mjs";
import { StyleError } from "../src/gemini.mjs";

const NOW = new Date("2026-12-09T10:00:00Z");
const hoursAgo = (h) => new Date(+NOW - h * 3600e3).toISOString();

function story(id, { group = "hu", reports = 3, written = true, at = 2, title = `Cím ${id}` } = {}) {
  return {
    id,
    group,
    category: group === "eu" ? "EU" : group === "world" ? "Világ" : "Magyarország",
    title,
    latest: hoursAgo(at),
    reports: Array.from({ length: reports }, (_, i) => ({ outlet: `o${i}`, title: `${title} (${i})`, url: `https://example.com/${id}/${i}`, published: hoursAgo(at) })),
    ...(written
      ? { ai: { v: 5, category: "Magyarország", headline: `${id} főcím`, lede: `A parlament 2026. december 8-án elfogadta a(z) ${id} javaslatot 120 igen szavazattal.`, body: [`A(z) ${id} javaslatot a kormány nyújtotta be.`], terms: [] } }
      : {}),
  };
}

const fake = (responses) => {
  const calls = [];
  const impl = async (url, init) => {
    calls.push(JSON.parse(init.body));
    const r = responses.shift();
    return new Response(JSON.stringify(r), { status: 200, headers: { "content-type": "application/json" } });
  };
  return { impl, calls };
};
const ok = (obj) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] });
const verdicts = (flags) => ok({ verdicts: flags.map((supported, i) => ({ id: i + 1, supported })) });

const six = () => ["a", "b", "c", "d", "e", "f"].map((id, i) => story(id, { reports: 6 - i }));
const goodItems = (n) => Array.from({ length: n }, (_, i) => ({ ref: `S${i + 1}`, text: `A parlament elfogadta a javaslatot ${120} igen szavazattal.` }));

test("dayKey uses the Budapest calendar day", () => {
  assert.equal(dayKey(new Date("2026-12-08T23:30:00Z")), "2026-12-09");
  assert.equal(dayKey(new Date("2026-12-08T22:30:00Z")), "2026-12-08");
});

test("pickDailyStories prefers covered Hungarian and EU stories; a world story leads only when clearly more covered", () => {
  const picked = pickDailyStories(
    [
      story("hu4", { reports: 4 }),
      story("world4", { group: "world", reports: 4 }), // counts as 0.8
      story("eu1", { group: "eu", reports: 1 }), // an official release counts alone
      story("hu1", { reports: 1, written: false }), // a single outlet's headline is left out
      story("world25", { group: "world", reports: 25 }), // clearly more covered: counts as 5
      story("old", { reports: 9, at: 30 }),
      story("hu3", { reports: 3, written: false }),
    ],
    NOW,
  );
  const ids = picked.map((s) => s.id);
  assert.deepEqual(ids.slice(0, 2), ["world25", "hu4"]);
  assert.ok(ids.indexOf("hu4") < ids.indexOf("world4"));
  assert.ok(!ids.includes("hu1"));
  assert.ok(!ids.includes("old")); // five recent stories are enough
  // Fewer than five stories in 24 hours: the window widens to 48.
  const few = pickDailyStories([story("a"), story("b"), story("old", { at: 30 }), story("older", { at: 50 })], NOW);
  assert.deepEqual(few.map((s) => s.id).sort(), ["a", "b", "old"]);
});

test("dailyInputs numbers the stories and marks headline-only and official ones", () => {
  const { inputs, prompt } = dailyInputs([story("a"), story("b", { written: false }), story("c", { group: "eu", reports: 1 })]);
  assert.deepEqual([...inputs.keys()], ["S1", "S2", "S3"]);
  assert.match(inputs.get("S1"), /a főcím/);
  assert.match(prompt, /\[S2\] \[címek\] Cím b \(0\) \| Cím b \(1\)/);
  assert.match(prompt, /\[S3\] \[hivatalos forrás\]/);
});

test("validateDaily drops unsupported numbers, unknown refs, duplicates and long items", () => {
  const ctx = dailyInputs(six());
  const raw = {
    items: [
      ...goodItems(5),
      { ref: "S6", text: "A javaslatot 300 képviselő támogatta." }, // 300 is not in S6
      { ref: "S9", text: "Ismeretlen történet." },
    ],
  };
  const { items, reasons } = validateDaily(raw, ctx);
  assert.equal(items.length, 5);
  assert.equal(reasons["number not in its sources"], 1);
  assert.equal(reasons["no valid source"], 1);

  const dup = { items: [...goodItems(5), { ref: "S1", text: "Megint az első." }] };
  assert.equal(validateDaily(dup, ctx).reasons["second item about one story"], 1);

  const long = { items: [...goodItems(5), { ref: "S6", text: "Egy. Kettő. Három mondat." }] };
  assert.equal(validateDaily(long, ctx).reasons["too long"], 1);

  assert.throws(() => validateDaily({ items: goodItems(3) }, ctx), /only 3 usable items/);
});

test("validateDaily sends stock phrasing and loaded words back, and drops them on the last attempt", () => {
  const ctx = dailyInputs(six());
  const raw = { items: [...goodItems(5), { ref: "S6", text: "A döntés történelmi fordulópont az ország számára." }] };
  assert.throws(() => validateDaily(raw, ctx), StyleError);
  const { items, reasons } = validateDaily(raw, ctx, { lastAttempt: true });
  assert.equal(items.length, 5);
  assert.equal(reasons.style, 1);
  // Attributed to someone, the same word is fine.
  const attributed = { items: [...goodItems(5), { ref: "S6", text: "A miniszter szerint a döntés történelmi." }] };
  assert.equal(validateDaily(attributed, ctx).items.length, 6);
});

test("writeDaily verifies every item and keeps only the supported ones, linking each to its story", async () => {
  const { impl, calls } = fake([ok({ items: goodItems(6) }), verdicts([true, true, true, true, true, false])]);
  const daily = await writeDaily(six(), { apiKey: "k", model: "m", fetchImpl: impl, now: NOW, log: () => {} });
  assert.equal(calls.length, 2);
  assert.match(calls[0].systemInstruction.parts[0].text, /3 perc alatt a nap/);
  assert.match(calls[1].systemInstruction.parts[0].text, /You check a Hungarian news write-up/);
  assert.equal(daily.v, DAILY_VERSION);
  assert.equal(daily.date, "2026-12-09");
  assert.equal(daily.minutes, 3);
  assert.equal(daily.items.length, 5);
  assert.deepEqual(daily.items[0], { text: goodItems(1)[0].text, storyId: "a", url: "https://example.com/a/0" });
  assert.deepEqual(daily.basedOn, ["a", "b", "c", "d", "e", "f"]);
  assert.deepEqual(daily.check, { items: 6, dropped: 1, verified: true });
});

test("writeDaily retries once with the reason, and gives up when too few items are supported", async () => {
  const bad = { items: goodItems(2) };
  const retry = fake([ok(bad), ok({ items: goodItems(5) }), verdicts([true, true, true, true, true])]);
  const daily = await writeDaily(six(), { apiKey: "k", model: "m", fetchImpl: retry.impl, now: NOW, log: () => {} });
  assert.equal(daily.items.length, 5);
  assert.match(retry.calls[1].systemInstruction.parts[0].text, /was rejected \(only 2 usable items/);

  const weak = fake([ok({ items: goodItems(5) }), verdicts([true, true, false, false, true])]);
  assert.equal(await writeDaily(six(), { apiKey: "k", model: "m", fetchImpl: weak.impl, now: NOW, log: () => {} }), null);
});

test("needsDaily: none, new day, top stories changed (at most every two hours), otherwise keep", () => {
  const picked = six();
  const prev = { v: DAILY_VERSION, date: "2026-12-09", generatedAt: hoursAgo(3), items: [], basedOn: ["a", "b", "c", "d", "e"] };
  assert.equal(needsDaily(null, picked, NOW), "none yet");
  assert.equal(needsDaily({ ...prev, date: "2026-12-08" }, picked, NOW), "new day");
  assert.equal(needsDaily(prev, picked, NOW), null);
  const changed = { ...prev, basedOn: ["a", "b", "c", "x", "y"] };
  assert.equal(needsDaily(changed, picked, NOW), "top stories changed");
  assert.equal(needsDaily({ ...changed, generatedAt: hoursAgo(1) }, picked, NOW), null);
  assert.equal(needsDaily({ ...prev, basedOn: ["a", "b", "c", "d", "x"] }, picked, NOW), null); // one new story is not enough
});

test("updateDaily keeps the previous summary without a key, on errors and when nothing changed", async () => {
  const prev = { v: DAILY_VERSION, date: "2026-12-09", generatedAt: hoursAgo(1), items: [{ text: "x", storyId: "a", url: "" }], basedOn: ["a", "b", "c", "d", "e"] };
  assert.equal(await updateDaily(prev, six(), { apiKey: "", model: "m", now: NOW }), prev);
  assert.equal(await updateDaily(prev, six(), { apiKey: "k", model: "m", now: NOW, fetchImpl: async () => assert.fail("no call expected") }), prev);
  const broken = async () => new Response("{}", { status: 403 });
  const old = { ...prev, date: "2026-12-08" };
  assert.equal(await updateDaily(old, six(), { apiKey: "k", model: "m", now: NOW, fetchImpl: broken, log: () => {} }), old);
  assert.equal(await updateDaily(undefined, six(), { apiKey: "k", model: "m", now: NOW, fetchImpl: broken, log: () => {} }), null);
});
