import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COUNTRIES } from "../src/countries.mjs";
import { decode } from "../src/feeds.mjs";
import { dueCountries, mergeStories, pickInputs, isHungarian, translateCountry, validateCountry } from "../src/country-news.mjs";

const now = Date.parse("2026-12-23T12:00:00Z");
const item = (outlet, title, h = 1, extra = {}) => ({ outlet, title, url: `https://${outlet}.example/${encodeURIComponent(title)}`, published: new Date(now - h * 3600e3).toISOString(), lead: "", ...extra });
const quiet = () => {};

test("every EU member except Hungary and 15 other European countries have 4 to 20 national sources with unique ids", () => {
  const eu = JSON.parse(readFileSync(new URL("../../content/eu-countries.json", import.meta.url))).countries.map((c) => c.code);
  const others = "GB CH NO IS RS UA BA ME MK AL XK MD TR BY RU".split(" ");
  assert.deepEqual(COUNTRIES.map((c) => c.code).sort(), [...eu.filter((c) => c !== "HU"), ...others].sort());
  for (const c of COUNTRIES) assert.ok(c.outlets.length >= 4 && c.outlets.length <= 20, `${c.code}: ${c.outlets.length}`);
  const ids = COUNTRIES.flatMap((c) => c.outlets.map((o) => o.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const o of COUNTRIES.flatMap((c) => c.outlets)) assert.match(o.url, /^https:\/\//);
});

test("hexadecimal entities in headlines are decoded", () => assert.equal(decode("&#xC9;DITO &amp; co"), "ÉDITO & co"));

test("inputs: recent, on topic, outlets take turns", () => {
  const items = [item("a", "a1", 1), item("a", "a2", 2), item("a", "a3", 3), item("b", "b1", 5), item("b", "old", 50), { ...item("c", "goal"), url: "https://c.example/sport/goal" }];
  assert.deepEqual(pickInputs(items, now, 3).map((i) => i.title), ["a1", "b1", "a2"]);
});

test("a story needs a real source, numbers from that source, and neutral wording", () => {
  const inputs = new Map([
    ["N1", item("a", "Dáil passes budget of 105 billion")],
    ["N2", item("b", "Budget passed")],
    ["N3", item("b", "Minister resigns")],
  ]);
  const s = (o) => ({ also: [], summary: "", topic: "Gazdaság", ...o });
  const { stories, dropped } = validateCountry(
    { stories: [
      s({ base: "N1", also: ["N2", "N9"], title: "Elfogadták a 105 milliárdos költségvetést", summary: "A kiadás 7 százalékkal nő." }),
      s({ base: "N7", title: "Nincs ilyen forrás" }),
      s({ base: "N3", title: "Botrányos lemondás" }),
    ] },
    inputs,
  );
  assert.equal(stories.length, 1);
  assert.deepEqual(stories[0].reports.map((r) => r.outlet), ["a", "b"]);
  assert.equal(stories[0].summaryHu, undefined, "a number that is not in the source drops the summary");
  assert.equal(dropped, 3);
  assert.ok(!("lead" in stories[0].reports[0]), "leads are never published");
});

const reply = (json) => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }] }) });
const country = COUNTRIES.find((c) => c.code === "IE");
const three = ["One", "Two", "Three"].map((t, i) => item(country.outlets[i].id, t, i + 1));

test("the second call removes unsupported stories; an unchecked answer is not published", async () => {
  const answer = { stories: [{ base: "N1", also: [], title: "Egy", summary: "", topic: "Belpolitika" }, { base: "N2", also: [], title: "Kettő", summary: "", topic: "Belpolitika" }] };
  let calls = 0;
  const ok = await translateCountry(country, three, { apiKey: "k", model: "m", now, log: quiet, fetchImpl: async () => reply(calls++ ? { verdicts: [{ id: 1, supported: true }, { id: 2, supported: false }] } : answer) });
  assert.deepEqual(ok.map((s) => s.titleHu), ["Egy"]);
  assert.ok(!("base" in ok[0]));
  calls = 0;
  const unchecked = await translateCountry(country, three, { apiKey: "k", model: "m", now, log: quiet, fetchImpl: async () => (calls++ ? { ok: false, status: 400, headers: new Headers(), text: async () => "x" } : reply(answer)) });
  assert.equal(unchecked, null);
});

test("earlier translated stories stay for three days, without repeats or untranslated ones", () => {
  const st = (id, h, hu = "x") => ({ id, titleHu: hu, latest: new Date(now - h * 3600e3).toISOString(), reports: [{ url: `u-${id}` }] });
  assert.deepEqual(mergeStories([st("n", 1)], [st("n", 1), st("p", 10), st("old", 80), st("raw", 2, undefined), { ...st("raw2", 2), titleHu: undefined }], now).map((s) => s.id).slice(0, 1), ["n"]);
  const ids = mergeStories([st("n", 1)], [st("n", 1), st("p", 10), st("old", 80), { ...st("raw2", 2), titleHu: undefined }], now).map((s) => s.id);
  assert.deepEqual(ids, ["n", "p"]);
});

test("countries take turns: never translated first, then the longest waiting", () => {
  const h = (n) => ({ translatedAt: new Date(now - n * 3600e3).toISOString() });
  const docs = new Map(COUNTRIES.map((c) => [c.code, h(1)]));
  docs.set("BG", h(9)).set("IE", h(5));
  docs.delete("MT");
  assert.deepEqual(dueCountries(docs, { max: 5, minAgeMs: 3 * 3600e3, now }).map((c) => c.code), ["MT", "BG", "IE"]);
});

test("without AI quota every country still gets its turn", () => {
  const docs = new Map();
  const seen = new Set();
  for (let run = 0; run < 3; run++)
    for (const c of dueCountries(docs, { max: 20, minAgeMs: 0, now })) {
      docs.set(c.code, { generatedAt: new Date(now + run * 3600e3).toISOString() });
      seen.add(c.code);
    }
  assert.equal(seen.size, COUNTRIES.length);
});

test("answers in another language or alphabet are refused, Hungarian ones with foreign names are not", () => {
  for (const t of [
    "Regierung beschließt dreißig Einbürgerungen im Interesse der Republik",
    "Vlada razriješila dvojicu državnih tajnika. Vlada je na osobni zahtjev razriješila državne tajnike.",
    "A Státní veterinární správa nařídila a hús kivonását, a je na za do od",
    "A bíróság a Γρηγόρης Δημητριάδης őrizetbe vételéről döntött",
  ]) assert.equal(isHungarian(t), false, t);
  for (const t of [
    "Rekordmennyiségű áramot importált Belgium",
    "Pedro Rollánt választották újra a spanyol szenátus elnökévé",
    "Marine Le Pen és Ursula von der Leyen egyeztetett",
    "Visszavágta a 2027-es gazdasági növekedési előrejelzését a Litván Bank",
  ]) assert.equal(isHungarian(t), true, t);
});

test("a used-up daily quota stops the run at once instead of retrying", async () => {
  const { generate, FatalGeminiError } = await import("../src/gemini.mjs");
  let calls = 0;
  const fetchImpl = async () => (calls++, new Response('{"error":{"details":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}]}}', { status: 429 }));
  await assert.rejects(generate({ apiKey: "k", model: "m", prompt: "p", fetchImpl }), FatalGeminiError);
  assert.equal(calls, 1);
});
