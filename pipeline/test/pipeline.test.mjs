import { test } from "node:test";
import assert from "node:assert/strict";
import { guessCategory, isPolitical, isRelevant, parseFeed } from "../src/feeds.mjs";
import { cluster, similarity, tokens } from "../src/cluster.mjs";
import { AI_VERSION, backoff, bannedHit, buildPrompt, COPY_RUN, explainStory, findCopiedRun, generate, labelInputs, lengthBudget, ownVoiceHit, StyleError, validate } from "../src/gemini.mjs";
import { baseForms, gatherBackground, nameCandidates } from "../src/background.mjs";
import { aiBudget, mergeWithPrevious, pickForAi } from "../src/run.mjs";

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

const story = {
  id: "s-1",
  reports: [
    {
      outlet: "telex",
      title: "Benyújtották a jövő évi költségvetést",
      url: "https://t.hu/1",
      published: "2026-12-03T05:00:00Z",
      lead: "A kormány szerdán benyújtotta a 2027-es költségvetés tervezetét az Országgyűlésnek. A parlament jövő héten kezdi a vitát.",
    },
    {
      outlet: "444",
      title: "Itt a jövő évi büdzsé",
      url: "https://4.hu/1",
      published: "2026-12-03T06:00:00Z",
      lead: "A tervezet 4,1 százalékos hiánnyal számol. Az ellenzék szerint kevés jut az egészségügyre, a kormány szerint a családokat segíti.",
    },
  ],
};
const background = [
  { kind: "wikipedia", title: "Országgyűlés", text: "Az Országgyűlés Magyarország törvényhozó szerve, 199 képviselőből áll.", url: "https://hu.wikipedia.org/wiki/Orsz%C3%A1ggy%C5%B1l%C3%A9s" },
  { kind: "explain", title: "költségvetés", text: "Az állam egy évre szóló terve a bevételeiről és a kiadásairól.", explainId: "koltsegvetes" },
];
const outletName = (id) => id;
const labelled = labelInputs(story, outletName, background);

const S = (text, ...refs) => ({ text, refs });
const V = (ref, ...texts) => ({ ref, sentences: texts.map((text) => ({ text })) });
const goodAi = {
  category: "Magyarország",
  headline: "A kormány benyújtotta a 2027-es költségvetés tervezetét",
  lede: S("A kormány szerdán az Országgyűlés elé vitte a 2027-es költségvetés tervezetét.", "F1", "F2"),
  paragraphs: [
    {
      subhead: "",
      sentences: [
        S("A képviselők a jövő héten kezdik tárgyalni a javaslatot.", "F1", "F2"),
        S("A 444 szerint a terv 4,1 százalékos hiánnyal számol.", "F2"), // one outlet only: moves to its part
        S("A költségvetés a jövő évi állami bevételeket és kiadásokat tartalmazza.", "F1", "F2"),
      ],
    },
    {
      subhead: "",
      sentences: [
        S("A végszavazás napját a források nem közölték.", "F1", "F2"),
        S("A vita jövő héten indul a parlamentben, addig a frakciók és a bizottságok is áttanulmányozhatják a tervezetet.", "F1", "F2"),
      ],
    },
  ],
  views: [V("F2", "A 444 úgy írja, hogy az ellenzék szerint kevés pénz jut az egészségügyre.", "A lap szerint a kormány azt mondja, hogy a tervezet a családokat segíti.")],
  framing: "same",
  background: [S("Az Országgyűlés 199 képviselőből áll.", "W1"), S("A költségvetés az állam egyéves pénzügyi terve.", "E1")],
  why: S("A tervezet dönti el, mennyi pénz jut jövőre az állami kiadásokra.", "F1", "F2"),
  terms: [
    { term: "költségvetés", surface: "költségvetés", explanation: "Az állam egy évre szóló pénzügyi terve: mennyi bevétel várható és mire költik.", inContext: "Itt a 2027-es évre szóló terv.", example: "" },
    { term: "általános vita", surface: "nincs a szövegben", explanation: "A parlamenti tárgyalás első szakasza, amikor a javaslat egészéről beszélnek.", inContext: "", example: "" },
  ],
};
const withSentence = (pi, si, sentence) => ({
  ...goodAi,
  paragraphs: goodAi.paragraphs.map((p, i) => (i === pi ? { ...p, sentences: p.sentences.map((x, j) => (j === si ? sentence : x)) } : p)),
});

test("labelInputs and buildPrompt number the feed (F) and background (W, E) inputs, with bylines and official sources", () => {
  assert.deepEqual(labelled.feed.map((f) => f.id), ["F1", "F2"]);
  assert.deepEqual(labelled.bg.map((b) => b.id), ["W1", "E1"]);
  const p = buildPrompt(story, outletName, background);
  assert.match(p, /\[F2\] 444: Itt a jövő évi büdzsé A tervezet 4,1/);
  assert.match(p, /\[W1\] Wikipédia, Országgyűlés:/);
  assert.match(p, /\[E1\] Politika360 magyarázat, költségvetés:/);
  const signed = { ...story, reports: [{ ...story.reports[0], author: "Kiss Anna" }, story.reports[1]] };
  assert.match(buildPrompt(signed, outletName), /\[F1\] telex \(szerző: Kiss Anna\):/);
  assert.match(buildPrompt({ ...story, group: "eu" }, outletName), /\[F1\] telex \[hivatalos forrás\]:/);
});

test("lengthBudget follows how many outlets reported and how much they wrote", () => {
  assert.match(lengthBudget(story), /120-250/);
  const long = "szó ".repeat(40);
  const many = (n) => ({ reports: Array.from({ length: n }, () => ({ lead: long })) });
  assert.match(lengthBudget(many(5)), /200-400/);
  assert.match(lengthBudget(many(8)), /300-600/);
});

test("validate keeps shared facts in our voice and moves a one-outlet claim to that outlet's attributed part", () => {
  const { ai, sentences, stats } = validate(goodAi, labelled);
  assert.equal(ai.v, AI_VERSION);
  assert.equal(ai.body.length, 2);
  assert.ok(!ai.body.join(" ").includes("4,1"));
  assert.equal(stats.moved, 1);
  assert.equal(ai.views.length, 1);
  assert.deepEqual(ai.views[0], {
    outlet: "444",
    title: "Itt a jövő évi büdzsé",
    url: "https://4.hu/1",
    sentences: [
      "A 444 szerint a terv 4,1 százalékos hiánnyal számol.",
      "A 444 úgy írja, hogy az ellenzék szerint kevés pénz jut az egészségügyre.",
      "A lap szerint a kormány azt mondja, hogy a tervezet a családokat segíti.",
    ],
  });
  assert.equal(ai.framing, "same");
  assert.equal(ai.subheads, undefined);
  assert.equal(ai.why, goodAi.why.text);
  assert.deepEqual(ai.background[0], { text: "Az Országgyűlés 199 képviselőből áll.", kind: "wikipedia", title: "Országgyűlés", url: background[0].url });
  assert.equal(ai.background[1].explainId, "koltsegvetes");
  assert.equal(ai.terms.length, 1); // a term whose surface is not in the text is dropped
  assert.equal(stats.dropped, 0);
  assert.equal(sentences.length, 1 + 4 + 3 + 2 + 1);
  assert.ok(sentences.filter((s) => s.attributed).every((s) => s.refs.length === 1 && s.refs[0] === "F2"));
});

test("validate: the first sentence must be a shared fact; an official source counts on its own; why needs two outlets", () => {
  // A one-outlet first sentence is not used; the first shared fact of the body takes its place.
  const { ai: promoted } = validate({ ...goodAi, lede: S(goodAi.lede.text, "F1") }, labelled);
  assert.equal(promoted.lede, "A képviselők a jövő héten kezdik tárgyalni a javaslatot.");
  assert.ok(!promoted.body.join(" ").includes(promoted.lede));
  const noFacts = { ...goodAi, lede: S(goodAi.lede.text, "F1"), paragraphs: [{ subhead: "", sentences: [S("A 444 szerint a terv 4,1 százalékos hiánnyal számol.", "F2")] }] };
  assert.throws(() => validate(noFacts, labelled), /first sentence must be a fact/);
  const eu = labelInputs({ ...story, group: "eu" }, outletName, background);
  const { ai } = validate({ ...goodAi, lede: S(goodAi.lede.text, "F1"), why: S(goodAi.why.text, "F1") }, eu);
  assert.equal(ai.why, goodAi.why.text);
  const { ai: one, stats } = validate({ ...goodAi, why: S(goodAi.why.text, "F2") }, labelled);
  assert.equal(one.why, undefined);
  assert.equal(stats.reasons["why from one outlet only"], 1);
});

test("validate drops sentences without a valid source, with the wrong kind of source, or with numbers the sources lack", () => {
  const raw = {
    ...withSentence(0, 1, S("A 444 szerint a terv 5,2 százalékos hiánnyal számol.", "F2")),
    views: [...goodAi.views, V("F1", "A Telex szerint a hiány 3 százalék.")],
    background: [S("Az Országgyűlés 199 képviselőből áll.", "F1"), S("Az Országgyűlés Budapesten ülésezik.", "W9")],
  };
  raw.paragraphs = [raw.paragraphs[0], { ...raw.paragraphs[1], sentences: [...raw.paragraphs[1].sentences, S("A tüntetők a Kossuth téren gyűltek össze.")] }];
  const { ai, stats } = validate(raw, labelled);
  assert.ok(!JSON.stringify(ai).includes("5,2"));
  assert.ok(!JSON.stringify(ai).includes("3 százalék")); // F1's own text has no such number
  assert.ok(!ai.body.join(" ").includes("tüntetők"));
  assert.equal(ai.background, undefined);
  assert.equal(stats.dropped, 5);
  assert.deepEqual(stats.reasons, { "number not in its sources": 2, "no valid source": 2, "wrong kind of source": 1 });
});

test("validate sends stock phrasing and loaded words in our voice back, and trims them on the last attempt", () => {
  const raw = withSentence(1, 0, S("A javaslat jelentős figyelmet kapott a közvélemény és a sajtó részéről.", "F1", "F2"));
  assert.throws(() => validate(raw, labelled), (e) => e instanceof StyleError && /jelentős figyelmet/.test(e.message));
  const { ai, stats } = validate(raw, labelled, { lastAttempt: true });
  assert.ok(!ai.body.join(" ").includes("figyelmet"));
  assert.equal(stats.reasons["stock phrasing"], 1);

  const loaded = withSentence(1, 0, S("A tervezet benyújtása botrányos módon zajlott a parlamentben.", "F1", "F2"));
  assert.throws(() => validate(loaded, labelled), (e) => e instanceof StyleError && /botrány/.test(e.message));
  // The same word is fine inside an outlet's attributed part.
  const attributed = { ...goodAi, views: [V("F2", "A 444 a tervezetet botrányosnak nevezi a lap szerint.")] };
  assert.ok(validate(attributed, labelled).ai.views[0].sentences.some((t) => t.includes("botrány")));
});

test("validate never lets an outlet be labelled politically, not even in an attributed part", () => {
  const raw = { ...goodAi, views: [V("F2", "A kormánypárti lap szerint a terv jó.")] };
  assert.throws(() => validate(raw, labelled), (e) => e instanceof StyleError && /kormánypárti lap/.test(e.message));
  assert.ok(bannedHit("az ellenzéki sajtó szerint"));
  assert.ok(bannedHit("egy független hírportál"));
});

test("validate keeps diverging versions at a similar length", () => {
  const long = V(
    "F2",
    "A 444 úgy írja, hogy az ellenzék szerint kevés pénz jut az egészségügyre.",
    "A lap szerint a kormány azt mondja, hogy a tervezet a családokat segíti.",
    "A 444 cikke szerint a terv 4,1 százalékos hiánnyal számol a következő évben.",
  );
  const raw = { ...goodAi, framing: "differ", views: [V("F1", "A Telex szerint jövő héten kezdődik a vita."), long] };
  const { ai } = validate(raw, labelled);
  assert.equal(ai.framing, "differ");
  assert.deepEqual(ai.views.map((v) => v.sentences.length), [1, 1]);
});

test("bannedHit catches the stock phrases readers flagged", () => {
  for (const t of [
    "A hétfői napon a kormány döntött.",
    "Ezzel kezdetét vette a vita.",
    "Az ügy jelentős figyelmet kapott.",
    "Felkeltette a közvélemény és a sajtó figyelmét.",
    "Ez alapjaiban rengetheti meg a rendszert.",
    "A következő időszakban kiderül.",
    "Ez fontos lépés a reform felé.",
  ])
    assert.ok(bannedHit(t), t);
  assert.equal(bannedHit("A kormány hétfőn benyújtotta a javaslatot."), null);
});

test("validate rejects too little supported text, too much text and verbatim copies", () => {
  const tiny = { ...goodAi, paragraphs: [{ subhead: "", sentences: [goodAi.paragraphs[0].sentences[0]] }], views: [] };
  assert.throws(() => validate(tiny, labelled), /too little supported text/);
  const huge = { subhead: "", sentences: Array.from({ length: 6 }, () => S("A kormány szerint a terv a családokat, a nyugdíjasokat, a diákokat, a vállalkozókat és a falvakban élőket egyaránt támogatja majd jövőre, a tervezet indoklása alapján.", "F1", "F2")) };
  assert.throws(() => validate({ ...goodAi, paragraphs: [huge, huge, huge, huge, huge] }, labelled), /too long/);
  // A sentence copied word for word (12+ words) is dropped; a copied headline rejects the answer.
  const copied = "A kormány szerdán benyújtotta a 2027-es költségvetés tervezetét az Országgyűlésnek. A parlament jövő héten kezdi a vitát.";
  const { ai, stats } = validate(withSentence(0, 0, S(copied, "F1", "F2")), labelled);
  assert.equal(stats.reasons["copies source wording"], 1);
  assert.ok(!ai.body.join(" ").includes("benyújtotta a 2027-es"));
  assert.throws(() => validate({ ...goodAi, headline: copied }, labelled), /copies source wording|bad headline/);
  // A short factual overlap (a name and a title) is not copying.
  assert.equal(findCopiedRun("Romsics Gergely lett a Magyar Külügyi Intézet új igazgatója.", ["Romsics Gergely lett a Magyar Külügyi Intézet új igazgatója, közölte a minisztérium."], COPY_RUN), null);
});

test("evaluation and party labels in our voice: headline and lede are rejected, attributed ones are kept", () => {
  for (const [headline, word] of [
    ["Szélsőjobboldali párt került hatalomra egy német tartományban", "Szélsőjobboldali"],
    ["Történelmi fordulat a parlamentben a költségvetés vitájában", "Történelmi"],
  ]) {
    assert.throws(() => validate({ ...goodAi, headline }, labelled), (e) => e instanceof StyleError && e.message.includes(word));
    assert.throws(() => validate({ ...goodAi, headline }, labelled, { lastAttempt: true }), /evaluation in the headline/);
  }
  assert.equal(ownVoiceHit("Merz: mély fordulópont a mai nap", { headline: true }), null);
  assert.equal(ownVoiceHit("Merz szerint ez mély fordulópont Németország történetében."), null);
  assert.equal(ownVoiceHit("Az AfD-t a német alkotmányvédelem szélsőjobboldaliként tartja nyilván."), null);
  assert.equal(ownVoiceHit("A kancellár „történelmi napnak” nevezte a keddet."), null);
  assert.equal(ownVoiceHit("Történelmi eseményként kedden az AfD alakíthat kormányt."), "Történelmi");
  assert.equal(ownVoiceHit("A populista párt nyerte a választást."), "populista");
  // A lede in our voice with evaluation: the answer goes back once; on the last attempt the lede is replaced by the first shared fact.
  const lede = S("Történelmi lépésként a kormány szerdán az Országgyűlés elé vitte a 2027-es költségvetés tervezetét.", "F1", "F2");
  assert.throws(() => validate({ ...goodAi, lede }, labelled), StyleError);
  const { ai, stats } = validate({ ...goodAi, lede }, labelled, { lastAttempt: true });
  assert.equal(ai.lede, "A képviselők a jövő héten kezdik tárgyalni a javaslatot.");
  assert.equal(stats.reasons["evaluation in our voice"], 1);
  // The same word in an outlet's attributed part is fine.
  const { ai: attributed } = validate({ ...goodAi, views: [V("F2", "A 444 szerint a költségvetés történelmi fordulópont.")] }, labelled);
  assert.match(attributed.views[0].sentences.join(" "), /történelmi fordulópont/);
});

test("v5 write-ups have no notes field (no empty notes)", () => {
  const { ai } = validate(goodAi, labelled);
  assert.equal("notes" in ai, false);
});

/** Minimal fetch stand-in that replays canned responses and records the requests. */
function fakeFetch(responses) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init, body: init?.body ? JSON.parse(init.body) : null });
    const r = responses.shift();
    return new Response(typeof r.body === "string" ? r.body : JSON.stringify(r.body), {
      status: r.status ?? 200,
      headers: r.headers ?? { "content-type": "application/json" },
    });
  };
  return { impl, calls };
}
const ok = (obj) => ({ body: { candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] } });
const allSupported = (n) => ok({ verdicts: Array.from({ length: n }, (_, i) => ({ id: i + 1, supported: true })) });
const opts = (impl, logs = []) => ({ apiKey: "k", model: "m", outletName, background, fetchImpl: impl, log: (l) => logs.push(l) });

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

test("explainStory writes, verifies and logs sentence counts; the prompt carries the length budget and sources", async () => {
  const logs = [];
  const { impl, calls } = fakeFetch([ok(goodAi), allSupported(11)]);
  const res = await explainStory(story, opts(impl, logs));
  assert.equal(calls.length, 2);
  assert.match(calls[0].body.systemInstruction.parts[0].text, /about 120-250 words/);
  assert.match(calls[0].body.contents[0].parts[0].text, /\[W1\]/);
  assert.match(calls[1].body.systemInstruction.parts[0].text, /check a Hungarian news write-up/);
  assert.equal(res.body.length, 2);
  assert.deepEqual(res.check, { sentences: 11, dropped: 0, verified: true });
  assert.match(logs.join("\n"), /s-1 ok: \d+ words, 11 sentences, 0 dropped by checks, 1 moved to an outlet's part, 1 outlet parts \(same\), verify: 11\/11 supported/);
});

test("explainStory removes the sentences the verification pass finds unsupported", async () => {
  const verdicts = Array.from({ length: 11 }, (_, i) => ({ id: i + 1, supported: i + 1 !== 6 && i + 1 !== 11 }));
  const { impl } = fakeFetch([ok(goodAi), ok({ verdicts })]);
  const res = await explainStory(story, opts(impl));
  assert.ok(!JSON.stringify(res.views).includes("4,1"));
  assert.equal(res.why, undefined);
  assert.equal(res.check.dropped, 2);
});

test("explainStory retries once when the first sentence is unsupported", async () => {
  const noLede = ok({ verdicts: Array.from({ length: 11 }, (_, i) => ({ id: i + 1, supported: i > 0 })) });
  const { impl, calls } = fakeFetch([ok(goodAi), noLede, ok(goodAi), allSupported(11)]);
  const res = await explainStory(story, opts(impl));
  assert.ok(res);
  assert.equal(calls.length, 4);
  assert.match(calls[2].body.systemInstruction.parts[0].text, /first sentence is not supported/);
});

test("explainStory sends stock phrasing back once, without asking for more length", async () => {
  const slop = withSentence(1, 1, S("Ezzel kezdetét vette a költségvetési vita.", "F1", "F2"));
  const { impl, calls } = fakeFetch([ok(slop), ok(goodAi), allSupported(11)]);
  const res = await explainStory(story, opts(impl));
  assert.ok(res);
  const retry = calls[1].body.systemInstruction.parts[0].text;
  assert.match(retry, /Rewrite those sentences as plain facts/);
  assert.doesNotMatch(retry, /expand/i);
});

test("explainStory gives up with null after two rejected answers (no padding loop)", async () => {
  const bad = { ...goodAi, headline: "Rövid" };
  const { impl, calls } = fakeFetch([ok(bad), ok(bad)]);
  const res = await explainStory(story, opts(impl));
  assert.equal(res, null);
  assert.equal(calls.length, 2);
  assert.match(calls[1].body.systemInstruction.parts[0].text, /Do not add text to reach a length/);
});

test("explainStory retries a busy model with backoff, then skips the story cleanly (no second write)", async () => {
  const busy = { status: 503, body: '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}' };
  const { impl, calls } = fakeFetch([busy, busy, busy, busy, busy, busy]);
  const logs = [];
  const saved = backoff.baseMs;
  backoff.baseMs = 1;
  try {
    assert.equal(await explainStory(story, opts(impl, logs)), null);
  } finally {
    backoff.baseMs = saved;
  }
  assert.equal(calls.length, 3); // the first try and two retries
  assert.match(logs.join(" "), /skipped, the model is busy: Gemini HTTP 503/);
  // A busy answer that clears up on the retry is used.
  const { impl: later } = fakeFetch([busy, ok(goodAi), allSupported(20)]);
  backoff.baseMs = 1;
  try {
    assert.ok(await explainStory(story, opts(later)));
  } finally {
    backoff.baseMs = saved;
  }
});

test("aiBudget raises the per-run limit while written stories still have an older AI version", () => {
  const cur = { ai: { v: AI_VERSION } };
  assert.equal(aiBudget([cur, {}], {}), 10);
  assert.equal(aiBudget([cur, { ai: { v: AI_VERSION - 1 } }], {}), 12);
  assert.equal(aiBudget([{ ai: { v: 1 } }], { MAX_AI_CATCHUP: "20" }), 20);
  assert.equal(aiBudget([cur], { MAX_AI_PER_RUN: "4" }), 4);
});

test("explainStory stops the run on an invalid key", async () => {
  const { impl } = fakeFetch([{ status: 400, body: "API key not valid. Please pass a valid API key. API_KEY_INVALID" }]);
  await assert.rejects(explainStory(story, opts(impl)), /API key not valid/);
});

test("baseForms strips Hungarian case endings from the last word of a name", () => {
  assert.ok(baseForms("Rétvári Bencét").includes("Rétvári Bence"));
  assert.ok(baseForms("Brüsszelben").includes("Brüsszel"));
  assert.deepEqual(nameCandidates(["Az Európai Bizottság szerint", "Az Európai Bizottság közölte, Brüsszelben"]).slice(0, 1), ["Európai Bizottság"]);
});

test("nameCandidates skips sentence-initial words and street names", () => {
  const names = nameCandidates([
    "Hivatalos: Pócs Jánost kitiltották a Parlamentből",
    "Felfüggesztették Pócs János mentelmi jogát",
    "Orbán Viktor is beleolvashatott a Szőlő utcai ügy irataiba",
  ]);
  assert.ok(!names.includes("Hivatalos"));
  assert.ok(!names.includes("Szőlő"));
  assert.ok(names.includes("Orbán Viktor"));
  assert.ok(names.includes("Pócs János"));
  assert.ok(names.includes("Parlamentből"));
});

test("gatherBackground looks names up on Wikipedia once per run and matches our explanations", async () => {
  const summary = { type: "standard", title: "Európai Bizottság", extract: "Az Európai Bizottság az Európai Unió végrehajtó szerve, a jogszabályokat ő javasolja.", content_urls: { desktop: { page: "https://hu.wikipedia.org/wiki/Eur%C3%B3pai_Bizotts%C3%A1g" } } };
  const fetchImpl = async (url) =>
    url.includes("Eur%C3%B3pai_Bizotts%C3%A1g") ? new Response(JSON.stringify(summary)) : new Response("{}", { status: 404 });
  const explains = [{ id: "kotelezettsegszegesi-eljaras", term: "kötelezettségszegési eljárás", aliases: ["kötelezettségszegési eljárás"], short: "Az eljárás, amellyel a Bizottság számon kéri az uniós jog betartását." }];
  const cache = new Map();
  const texts = ["Az Európai Bizottság kötelezettségszegési eljárást indított", "Az Európai Bizottság szerint"];
  const items = await gatherBackground(texts, { fetchImpl, cache, explains });
  assert.equal(items[0].kind, "wikipedia");
  assert.equal(items[0].title, "Európai Bizottság");
  assert.ok(items.some((i) => i.kind === "explain" && i.explainId === "kotelezettsegszegesi-eljaras"));
  assert.ok(cache.has("Európai Bizottság"));
});

test("gatherBackground matches a short term only as a word with a case ending, and skips articles about a first name", async () => {
  const explains = [{ id: "kata", term: "kata", aliases: ["kata"], short: "Kisvállalkozóknak szóló adózási forma, havi fix összeggel." }];
  const name = { type: "standard", title: "Katalin", extract: "A Katalin görög eredetű női név, a görög név magyar változata, sok országban ismert." };
  const fetchImpl = async () => new Response(JSON.stringify(name));
  assert.deepEqual(await gatherBackground(["Novák Katalin a bizottság ülésén válaszolt"], { fetchImpl, explains, maxWiki: 1 }), []);
  const hit = await gatherBackground(["A katát módosították"], { fetchImpl: async () => new Response("{}", { status: 404 }), explains });
  assert.equal(hit[0]?.explainId, "kata");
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

test("parseFeed keeps the byline from dc:creator, RSS author or Atom author, never a bare address", () => {
  const rss = `<rss xmlns:dc="http://purl.org/dc/elements/1.1/"><channel>
    <item><title>A</title><link>https://x.hu/a</link><pubDate>Thu, 03 Dec 2026 08:00:00 GMT</pubDate><dc:creator>Kiss Anna</dc:creator></item>
    <item><title>B</title><link>https://x.hu/b</link><pubDate>Thu, 03 Dec 2026 08:00:00 GMT</pubDate><author>szerk@x.hu (Nagy Béla)</author></item>
    <item><title>C</title><link>https://x.hu/c</link><pubDate>Thu, 03 Dec 2026 08:00:00 GMT</pubDate><author>szerk@x.hu</author></item>
    <item><title>E</title><link>https://x.hu/e</link><pubDate>Thu, 03 Dec 2026 08:00:00 GMT</pubDate><dc:creator>- BBD -</dc:creator></item>
  </channel></rss>`;
  assert.deepEqual(parseFeed(rss, "x").map((i) => i.author), ["Kiss Anna", "Nagy Béla", undefined, undefined]);
  // The Guardian's live blogs and desk bylines, and an outlet that signs with its own name.
  const items = [
    "Tom Ambrose (now) and Yohannes Lowe (earlier)",
    "Shrai Popat (now); Léonie Chao-Fong and Tom Ambrose (earlier)",
    "now",
    "Patrick Butler Social policy editor",
    "Lisa O’Carroll Senior correspondent",
    "Kate Connolly in Berlin",
    "Leyland Cecco in Toronto and agencies",
    "Jennifer Rankin in Brussels and Chris Stein in Washington",
    "Agence France-Presse",
    "Reuters",
    "Magyar Hírlap",
    "- nms -",
    "staff",
    "2026-12-08 09:30",
    "Kalo Jávor, Brehovszki Anita",
    "A reporter in southern Yemen, William Christou",
    "Ben Smee with agencies",
    "Emma Graham-Harrison Chief Middle",
    "Ursula von der Leyen",
  ];
  const live = `<rss xmlns:dc="http://purl.org/dc/elements/1.1/"><channel>${items
    .map((c, i) => `<item><title>L${i}</title><link>https://www.theguardian.com/world/live/${i}</link><pubDate>Tue, 08 Dec 2026 08:00:00 GMT</pubDate><dc:creator>${c}</dc:creator></item>`)
    .join("")}</channel></rss>`;
  assert.deepEqual(
    parseFeed(live, "guardian").map((i) => i.author),
    [
      "Tom Ambrose, Yohannes Lowe",
      "Shrai Popat, Léonie Chao-Fong, Tom Ambrose",
      undefined,
      "Patrick Butler",
      "Lisa O’Carroll",
      "Kate Connolly",
      "Leyland Cecco",
      "Jennifer Rankin, Chris Stein",
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      "Kalo Jávor, Brehovszki Anita",
      "William Christou",
      "Ben Smee",
      "Emma Graham-Harrison",
      "Ursula von der Leyen",
    ],
  );
  const atom = `<feed><entry><title>D</title><link href="https://x.hu/d"/><updated>2026-12-03T08:00:00Z</updated><author><name>Tóth Cili</name></author></entry></feed>`;
  assert.equal(parseFeed(atom, "x")[0].author, "Tóth Cili");
});
