import { test } from "node:test";
import assert from "node:assert/strict";
import { guessCategory, isPolitical, isRelevant, parseFeed } from "../src/feeds.mjs";
import { cluster, similarity, tokens } from "../src/cluster.mjs";
import { AI_VERSION, explainStory, findCopiedRun, generate, validate } from "../src/gemini.mjs";
import { mergeWithPrevious, pickForAi } from "../src/run.mjs";

const item = (outlet, title, published, url = `https://${outlet}.hu/${encodeURIComponent(title)}`, lead = "") => ({
  outlet,
  title,
  url,
  published,
  lead,
});

test("parseFeed reads RSS items and drops ones without a link or date", () => {
  const xml = `<rss><channel>
    <item><title><![CDATA[Elfogadta az Országgyűlés a költségvetést]]></title><link>https://a.hu/1</link>
      <pubDate>Wed, 03 Dec 2026 06:00:00 GMT</pubDate><description>&lt;p&gt;Bevezető &amp;amp; szöveg&lt;/p&gt;</description></item>
    <item><title>Nincs dátum</title><link>https://a.hu/2</link></item>
  </channel></rss>`;
  const items = parseFeed(xml, "a");
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "Elfogadta az Országgyűlés a költségvetést");
  assert.equal(items[0].published, "2026-12-03T06:00:00.000Z");
  assert.match(items[0].lead, /Bevezető/);
});

test("parseFeed drops items with malformed or non-http links instead of failing", () => {
  const xml = `<rss><channel>
    <item><title>Rossz link</title><link>http://exa mple .hu/[x</link><pubDate>Wed, 03 Dec 2026 06:00:00 GMT</pubDate></item>
    <item><title>Nem web</title><link>javascript:alert(1)</link><pubDate>Wed, 03 Dec 2026 06:00:00 GMT</pubDate></item>
    <item><title>A kormány döntött</title><link>https://ok.hu/1</link><pubDate>Wed, 03 Dec 2026 06:00:00 GMT</pubDate></item>
  </channel></rss>`;
  const items = parseFeed(xml, "a");
  assert.deepEqual(items.map((i) => i.url), ["https://ok.hu/1"]);
  assert.doesNotThrow(() => items.forEach(isPolitical));
});

test("parseFeed reads RSS 1.0 (RDF) feeds", () => {
  const xml = `<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:dc="http://purl.org/dc/elements/1.1/">
    <channel><title>World</title></channel>
    <item><title>Summit ends</title><link>https://dw.com/a</link><dc:date>2026-12-03T06:00:00Z</dc:date></item>
    <item><title>Talks resume</title><link>https://dw.com/b</link><dc:date>2026-12-03T07:00:00Z</dc:date></item>
  </rdf:RDF>`;
  assert.deepEqual(parseFeed(xml, "dw").map((i) => i.url), ["https://dw.com/a", "https://dw.com/b"]);
});

test("isRelevant: EU and world feeds keep news but drop sport and culture sections", () => {
  const it = (url) => ({ url, title: "Match report", lead: "" });
  assert.ok(isRelevant(it("https://www.theguardian.com/world/2026/dec/03/x"), "world"));
  assert.ok(!isRelevant(it("https://www.theguardian.com/football/2026/dec/03/x"), "world"));
  assert.ok(isRelevant(it("https://www.europarl.europa.eu/news/en/press-room/x"), "eu"));
  assert.ok(!isRelevant(it("https://telex.hu/belfold/x"), "hu")); // no political keyword
});

test("guessCategory sorts headline-only stories", () => {
  assert.equal(guessCategory("Brüsszel újabb uniós pénzeket fagyaszt be", "hu"), "EU");
  assert.equal(guessCategory("Ukrajnai béketárgyalás Genfben", "hu"), "Világ");
  assert.equal(guessCategory("Emelkedik a gázár a lakosságnak", "hu"), "Magyarország");
  assert.equal(guessCategory("Anything", "world"), "Világ");
});

test("parseFeed reads Atom entries with link href", () => {
  const xml = `<feed><entry><title>EU-csúcs Brüsszelben</title><link rel="alternate" href="https://b.hu/x"/>
    <updated>2026-12-02T10:00:00Z</updated><summary>Rövid</summary></entry></feed>`;
  const [it] = parseFeed(xml, "b");
  assert.equal(it.url, "https://b.hu/x");
});

test("isPolitical keeps politics and drops sport sections and look-alike words", () => {
  assert.ok(isPolitical(item("x", "A kormány új rendeletet adott ki", "2026-12-03T06:00:00Z")));
  assert.ok(isPolitical(item("x", "Az EU-s támogatásokról vitáztak", "2026-12-03T06:00:00Z")));
  assert.ok(!isPolitical(item("x", "Erős lett az euró a forinttal szemben", "2026-12-03T06:00:00Z")));
  assert.ok(
    !isPolitical(item("x", "A klub elnöke a párt támogatója", "2026-12-03T06:00:00Z", "https://x.hu/sport/foci/2026/1")),
  );
});

test("tokens and similarity match differently worded headlines about one story", () => {
  const a = tokens("Fejes Péter legfőbb ügyész nem fog szotyizni");
  const b = tokens("Az új legfőbb ügyész, Fejes Péter ígérete");
  assert.ok(similarity(a, b) >= 0.5);
});

test("cluster groups the same story across outlets, one report per outlet", () => {
  const stories = cluster([
    item("telex", "Fejes Péter legfőbb ügyész interjút adott", "2026-12-03T05:00:00Z"),
    item("444", "Interjút adott Fejes Péter legfőbb ügyész", "2026-12-03T06:00:00Z"),
    item("telex", "Fejes Péter legfőbb ügyész újabb interjút adott", "2026-12-03T07:00:00Z"),
    item("hvg", "Elfogadták a vagyonadót a parlamentben", "2026-12-03T06:30:00Z"),
  ]);
  assert.equal(stories.length, 3);
  assert.deepEqual(stories[0].items.map((i) => i.outlet), ["telex", "444"]);
});

test("findCopiedRun spots an 8-word run copied from a source, ignoring case and punctuation", () => {
  const src = ["A kormány szerdán benyújtotta a jövő évi költségvetésről szóló törvényjavaslatot az Országgyűlésnek."];
  assert.ok(findCopiedRun("Hír: a Kormány szerdán benyújtotta a jövő évi költségvetésről szóló törvényjavaslatot.", src));
  assert.equal(findCopiedRun("A kabinet benyújtotta a 2027-es büdzsé tervezetét a parlamentnek szerdán.", src), null);
});

// Five distinct paragraphs, combined into eight longer ones so the body is about 800 words.
const BASE = [
    "A kabinet szerdán a parlament elé vitte a következő évre szóló költségvetését, amelyről a képviselők a jövő héten kezdenek vitát. A javaslat az állam bevételeit és kiadásait egy teljes évre előre rögzíti, ezért minden évben az egyik legfontosabb törvény, amelyet az Országgyűlés tárgyal.",
    "A kormányoldal szerint a terv a családokat segíti, és több pénzt szán a lakhatási támogatásokra. Az ellenzéki pártok szerint viszont nem kezeli az árak emelkedését, és kevés jut belőle az egészségügyre. A források mindkét álláspontot idézik, a szavazás időpontját még nem jelentették be.",
    "Az egyik forrás azt is kiemeli, hogy a tervezet a tavalyinál nagyobb hiánnyal számol, egy másik a nyugdíjakra szánt összegekről ír részletesebben. A számokat a tárgyalás során még módosíthatják, ezért a végleges változat eltérhet attól, amit most benyújtottak.",
    "A költségvetés elfogadása több lépésből áll. Először általános vita következik, amelyben a javaslat egészéről beszélnek, majd a bizottságok a részleteket tárgyalják, és a képviselők módosító javaslatokat nyújthatnak be. A végén a parlament egészében szavaz a törvényről, amely csak ezután lép hatályba. Ha a parlament elfogadja, a köztársasági elnök aláírja, és a törvényt kihirdetik a hivatalos lapban.",
    "A következő lépés tehát a parlamenti vita, amelynek kezdetét a források a jövő hétre teszik. Addig a frakciók kialakítják az álláspontjukat, és a szakmai szervezetek is véleményezhetik a tervezetet, mielőtt a képviselők döntenek róla. A végszavazás pontos napját a házelnök jelöli ki, amikor a bizottsági szakasz lezárul, és ezt a források szerint még nem tették közzé.",
]
const goodAi = {
  category: "Magyarország",
  headline: "A kabinet benyújtotta a jövő évi pénzügyi tervet",
  lede: "A kabinet szerdán a parlament elé vitte a következő évre szóló pénzügyi tervét, a vita jövő héten kezdődik.",
  body: Array.from({ length: 8 }, (_, i) => `${BASE[i % 5]} ${BASE[(i + 2) % 5]}`),
  subheads: ["Ez nem jelenik meg", "", "Mit mondanak a felek?", "", "A háttér", "", "Mi jön most?", ""],
  notes: Array.from({ length: 8 }, (_, i) => `Ez a ${i + 1}. bekezdés magyarázata egyszerű szavakkal.`),
  why: "A terv meghatározza, mennyi pénz jut jövőre iskolákra, kórházakra és támogatásokra.",
  terms: [
    { term: "költségvetés", surface: "költségvetését", explanation: "Az állam egy évre szóló pénzügyi terve: mennyi bevétel várható és mire költik.", inContext: "Itt a 2027-es évre szóló terv.", example: "" },
    { term: "általános vita", surface: "nincs a szövegben", explanation: "A parlamenti tárgyalás első szakasza, amikor a javaslat egészéről beszélnek.", inContext: "", example: "Mint amikor egy osztály először a kirándulás ötletéről beszél, nem a részletekről." },
  ],
};

test("validate accepts a good answer, locates term surfaces and drops empty fields", () => {
  const v = validate(goodAi, ["Benyújtották a költségvetést"]);
  assert.equal(v.v, AI_VERSION);
  assert.equal(v.body.length, 8);
  assert.equal(v.subheads[0], ""); // never before the first paragraph
  assert.equal(v.subheads[2], "Mit mondanak a felek?");
  assert.equal(v.terms.length, 2);
  assert.equal(v.terms[0].surface, "költségvetését");
  assert.equal("example" in v.terms[0], false);
  assert.equal("surface" in v.terms[1], false); // not found in body: shown in the list, not highlighted
  assert.equal(v.notes.length, v.body.length);
});

test("validate rejects too-short summaries and verbatim copies", () => {
  assert.throws(() => validate({ ...goodAi, body: ["Rövid."] }, []), /too short/);
  assert.throws(() => validate({ ...goodAi, body: goodAi.body.slice(0, 3) }, []), /too short/);
  assert.throws(() => validate({ ...goodAi, body: goodAi.body.map((p) => `${p} ${p}`) }, []), /too long/);
  const src = [goodAi.body[0]];
  assert.throws(() => validate(goodAi, src), /copies source wording/);
});

const story = {
  id: "s-1",
  reports: [
    { outlet: "telex", title: "Benyújtották a költségvetést", url: "https://t.hu/1", published: "2026-12-03T05:00:00Z", lead: "" },
    { outlet: "444", title: "Itt a jövő évi büdzsé", url: "https://4.hu/1", published: "2026-12-03T06:00:00Z", lead: "" },
  ],
};

/** Minimal fetch stand-in that replays canned responses and records the requests. */
function fakeFetch(responses) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    const r = responses.shift();
    return new Response(typeof r.body === "string" ? r.body : JSON.stringify(r.body), {
      status: r.status ?? 200,
      headers: r.headers ?? {},
    });
  };
  return { impl, calls };
}
const ok = (obj) => ({ body: { candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] } });

test("generate sends the key in a header (not the URL) and requests JSON output", async () => {
  const { impl, calls } = fakeFetch([ok(goodAi)]);
  const out = await generate({ apiKey: "test-key", model: "m", prompt: "p", fetchImpl: impl });
  assert.equal(out.category, "Magyarország");
  assert.equal(calls[0].init.headers["x-goog-api-key"], "test-key");
  assert.ok(!calls[0].url.includes("test-key"));
  assert.equal(calls[0].body.generationConfig.responseMimeType, "application/json");
});

test("generate falls back to a schema-in-prompt request when responseJsonSchema is rejected", async () => {
  const { impl, calls } = fakeFetch([
    { status: 400, body: 'Invalid JSON payload received. Unknown name "responseJsonSchema"' },
    ok(goodAi),
  ]);
  await generate({ apiKey: "k", model: "m", prompt: "p", fetchImpl: impl });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].body.generationConfig.responseJsonSchema, undefined);
  assert.match(calls[1].body.systemInstruction.parts[0].text, /JSON Schema/);
});

test("explainStory retries with the rejection reason, then gives up with null", async () => {
  const bad = { ...goodAi, headline: "Rövid" };
  const { impl, calls } = fakeFetch([ok(bad), ok(bad), ok(bad)]);
  const res = await explainStory(story, { apiKey: "k", model: "m", outletName: (id) => id, fetchImpl: impl, log: () => {} });
  assert.equal(res, null);
  assert.equal(calls.length, 3);
  assert.match(calls[1].body.systemInstruction.parts[0].text, /previous answer was rejected/);
});

test("explainStory sends a too-short answer back to be expanded, instead of starting over", async () => {
  const short = { ...goodAi, body: goodAi.body.slice(0, 5) };
  const { impl, calls } = fakeFetch([ok(short), ok(goodAi)]);
  const res = await explainStory(story, { apiKey: "k", model: "m", outletName: (id) => id, fetchImpl: impl, log: () => {} });
  assert.ok(res);
  assert.equal(calls.length, 2);
  assert.match(calls[1].body.contents[0].parts[0].text, /Az előző válaszod/);
  assert.match(calls[1].body.systemInstruction.parts[0].text, /expand each body paragraph to 110-150 words/);
});

test("explainStory keeps a shorter but valid story on the last attempt rather than none", async () => {
  const short = { ...goodAi, body: goodAi.body.slice(0, 5) };
  const { impl, calls } = fakeFetch([ok(short), ok(short), ok(short)]);
  const res = await explainStory(story, { apiKey: "k", model: "m", outletName: (id) => id, fetchImpl: impl, log: () => {} });
  assert.equal(calls.length, 3);
  assert.equal(res.body.length, 5);
});

test("explainStory stops the run on an invalid key", async () => {
  const { impl } = fakeFetch([{ status: 400, body: "API key not valid. Please pass a valid API key. API_KEY_INVALID" }]);
  await assert.rejects(
    explainStory(story, { apiKey: "bad", model: "m", outletName: (id) => id, fetchImpl: impl, log: () => {} }),
    /API key not valid/,
  );
});

test("mergeWithPrevious keeps id, firstSeen and AI text when a report URL carries over", () => {
  const prev = {
    stories: [{ id: "s-old", firstSeen: "2026-12-02T10:00:00Z", reports: [{ url: "https://4.hu/1" }], ai: { basedOn: 1 } }],
  };
  const [s] = mergeWithPrevious([{ items: story.reports, latest: "2026-12-03T06:00:00Z" }], prev, "2026-12-03T07:00:00Z");
  assert.equal(s.id, "s-old");
  assert.equal(s.firstSeen, "2026-12-02T10:00:00Z");
  assert.deepEqual(s.ai, { basedOn: 1 });
});

test("pickForAi takes turns across groups, prefers unexplained stories, re-explains grown ones", () => {
  const mk = (id, n, ai, group = "hu") => ({ id, group, reports: Array(n).fill({}), ...(ai ? { ai: { v: AI_VERSION, ...ai } } : {}) });
  const groups = { hu: { aiTop: 10, weight: 2 }, world: { aiTop: 1, weight: 1 } };
  const stories = [mk("a", 3, { basedOn: 3 }), mk("b", 5, { basedOn: 2 }), mk("w1", 1, null, "world"), mk("w2", 1, null, "world"), mk("c", 1)];
  const picked = pickForAi(stories, { max: 5, groups });
  assert.deepEqual(picked.map((s) => s.id), ["c", "b", "w1"]);
});

test("pickForAi skips stories with fewer sources than the group minimum", () => {
  const mk = (id, n) => ({ id, group: "hu", reports: Array(n).fill({}) });
  const picked = pickForAi([mk("two", 2), mk("three", 3)], { max: 5, groups: { hu: { aiTop: 5, minReports: 3 } } });
  assert.deepEqual(picked.map((s) => s.id), ["three"]);
});

test("pickForAi re-explains stories written in an older format", () => {
  const old = { id: "o", group: "hu", reports: [{}], ai: { basedOn: 1 } }; // v1 had no "v"
  assert.deepEqual(pickForAi([old], { max: 5, groups: { hu: { aiTop: 5 } } }).map((s) => s.id), ["o"]);
});

test("pickForAi re-writes stories from an older AI version after the new ones", () => {
  const mk = (id, ai) => ({ id, group: "hu", reports: Array(3).fill({}), ...(ai ? { ai } : {}) });
  const stories = [mk("old", { v: AI_VERSION - 1, basedOn: 3 }), mk("current", { v: AI_VERSION, basedOn: 3 }), mk("new", null)];
  const picked = pickForAi(stories, { max: 5, groups: { hu: { aiTop: 10 } } });
  assert.deepEqual(picked.map((s) => s.id), ["new", "old"]);
});
