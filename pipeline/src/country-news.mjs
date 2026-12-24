// National news, per country (see countries.mjs): fetch every national feed -> pick, group and translate the political
// headlines with Gemini -> data/countries/<CODE>.json. Runs after the main pipeline (run.mjs) in the same job.
//
// Usage:  node src/country-news.mjs [--no-ai] [--only BG,IE] [--print]
// Env:    GEMINI_API_KEY, GEMINI_MODEL     as in run.mjs; without a key a country keeps its earlier translations, and
//                                          a country that has none yet shows the original headlines
//         MAX_COUNTRIES_PER_RUN (14)       countries translated per run, the longest waiting first
//         COUNTRY_MIN_AGE_H (20)            hours before a country is translated again
//         COUNTRIES_DIR                    default ../data/countries
//
// What is published: the outlet's own headline with a link, and our Hungarian version of it plus at most one or two
// sentences. Feed leads are AI input only and are never stored. Checks before anything is published: every story rests on one
// named input, every number must be in that input, stock and loaded wording is refused (gemini.mjs), and a second
// call drops what the input does not support.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { storyId } from "./cluster.mjs";
import { COUNTRIES } from "./countries.mjs";
import { fetchOutlet, onTopicPath } from "./feeds.mjs";
import { bannedHit, BusyGeminiError, DEFAULT_MODEL, FatalGeminiError, generate, ownVoiceHit, sentenceProblem, STYLE_RULES, verifySentences } from "./gemini.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const HOUR = 3600e3;
const WINDOW_MS = 36 * HOUR; // headlines offered to the model
const KEEP_MS = 72 * HOUR; // how long a translated story stays on the page
export const MAX_INPUTS = 72;
export const MAX_STORIES = 24;
const num = (v, d) => (Number.isFinite(Number(v)) && v !== "" && v != null ? Number(v) : d);

export const TOPICS = ["Belpolitika", "Külpolitika", "Gazdaság", "Társadalom", "Igazságügy"];

export const SCHEMA = {
  type: "object",
  properties: {
    stories: {
      type: "array",
      maxItems: 12,
      items: {
        type: "object",
        properties: {
          base: { type: "string", description: 'The one N id the Hungarian text is based on, e.g. "N4".' },
          also: { type: "array", items: { type: "string" }, description: "Other N ids that report exactly the same event." },
          title: { type: "string", description: "Neutral Hungarian headline, at most 14 words." },
          summary: { type: "string", description: "One or two short Hungarian sentences from the base input only; empty if the headline says everything." },
          topic: { type: "string", enum: TOPICS },
        },
        required: ["base", "also", "title", "summary", "topic"],
      },
    },
  },
  required: ["stories"],
};

export const PROMPT = `You edit the country pages of Politika360, a neutral Hungarian political news site for 16-25 year olds.
You get numbered headlines (N1, N2, ...) with their leads from the national press of ONE country, in its own languages.

ALWAYS answer in Hungarian: every title and every summary, whatever language the inputs are in. Never answer in the
inputs' language, and never leave Greek or Cyrillic letters in the text.

Pick up to 12 stories about that country's public affairs: government, parliament, elections, parties, laws, budget,
courts in cases about politics or public money, foreign policy, big social or economic decisions. Skip sport,
celebrities, weather, traffic, accidents, product recalls, ordinary crime and its trials, lifestyle, recipes, opinion pieces, interviews without news, and world news that does not
involve the country. Most important first; prefer stories several outlets report. Return fewer if there are fewer.

For each story: base = the ONE input your text is based on; also = other inputs about exactly the same event.
Translate into natural Hungarian, in your own words, only what the base input says. Add no context, date, number, name,
office or explanation that is not in it. If it is unclear who someone is, use the name as written. Transliterate Greek
and Bulgarian names the usual Hungarian way. If a headline is ambiguous without the article, skip it.

STYLE: ${STYLE_RULES}

NEUTRALITY: no evaluative or loaded words in our own voice, even if the original headline has them; attribute claims to
who makes them. Name parties, never label them. Never say which outlet is on which side.`;

/** The inputs for one country: relevant sections only, newest first, taking turns between outlets so none dominates. */
export function pickInputs(items, now = Date.now(), max = MAX_INPUTS) {
  const seen = new Set();
  const byOutlet = new Map();
  for (const it of [...items].sort((a, b) => b.published.localeCompare(a.published))) {
    const t = Date.parse(it.published);
    if (t < now - WINDOW_MS || t > now + HOUR || seen.has(it.url) || !onTopicPath(it)) continue;
    seen.add(it.url);
    byOutlet.set(it.outlet, [...(byOutlet.get(it.outlet) ?? []), it]);
  }
  const queues = [...byOutlet.values()];
  const out = [];
  for (let i = 0; out.length < max && queues.some((q) => i < q.length); i++) for (const q of queues) if (i < q.length && out.length < max) out.push(q[i]);
  return out;
}

// Small words that give a language away. The model sometimes answers in the inputs' language (seen with German and
// Croatian), and leaves Greek or Cyrillic names as they are.
const HU_WORDS = new Set("a az egy és is nem hogy de meg már még csak miatt szerint után előtt ellen között által alatt felett lesz lett volt van nincs vagy ami aki amely akik majd több új őt ezt azt mint sem se ne ha így idén jövőre".split(" "));
const FOREIGN_WORDS = new Set("der die das und für von mit den dem ein eine zu im auf je na za od će se u i su nad pro ze po do w z że nie jest the of and to in for on il la le les de des du et en el los las un una che di del per och att för på av er og til det op het een van voor ir ar par uz ja on".split(" "));

const NAME_PARTS = new Set("von der den van de del des la le el di du et".split(" "));

/** True when the text reads as Hungarian, in Latin letters. */
export function isHungarian(text) {
  if (/[\p{Script=Greek}\p{Script=Cyrillic}]/u.test(text)) return false;
  // Capitalised words are left out: names such as "Le Pen" or "Van der Bellen" say nothing about the language.
  const words = (text.match(/\p{L}+/gu) ?? []).filter((w, i) => i === 0 || w === w.toLocaleLowerCase("hu")).map((w) => w.toLocaleLowerCase("hu"));
  const hu = words.filter((w) => HU_WORDS.has(w)).length;
  // With a Hungarian word present, "von der" and the like are taken as parts of a name.
  const foreign = words.filter((w) => FOREIGN_WORDS.has(w) && !(hu > 0 && NAME_PARTS.has(w))).length;
  if (foreign > hu) return false;
  return hu > 0 || /[őűáéíóú]/i.test(words.join(" "));
}

const clean = (s) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");
const report = ({ outlet, title, url, published }) => ({ outlet, title, url, published });
const latest = (reports) => reports.map((r) => r.published).sort().at(-1);

/** Turns the model's answer into stories, dropping what fails a check. `inputs` maps N ids to feed items. */
export function validateCountry(raw, inputs) {
  const texts = new Map([...inputs].map(([id, it]) => [id, `${it.title}. ${it.lead ?? ""}`]));
  const used = new Set();
  const stories = [];
  let dropped = 0;
  for (const s of Array.isArray(raw?.stories) ? raw.stories : []) {
    const base = clean(s?.base);
    const title = clean(s?.title).replace(/\.$/, "");
    let summary = clean(s?.summary);
    const bad = (text, opts) => sentenceProblem({ text, refs: [base] }, texts, /^N\d+$/) ?? (isHungarian(text) ? null : "not Hungarian") ?? bannedHit(text) ?? ownVoiceHit(text, opts);
    if (!title || title.length > 160 || used.has(base) || bad(title, { headline: true })) {
      dropped++;
      continue;
    }
    if (summary && (summary.length > 420 || bad(summary))) {
      summary = "";
      dropped++;
    }
    used.add(base);
    const reports = [inputs.get(base)];
    for (const id of Array.isArray(s.also) ? s.also : []) {
      const it = inputs.get(id);
      if (!it || used.has(id) || reports.some((r) => r.outlet === it.outlet)) continue;
      used.add(id);
      reports.push(it);
    }
    stories.push({
      id: storyId(reports[0].url),
      base,
      titleHu: title,
      ...(summary ? { summaryHu: summary } : {}),
      topic: TOPICS.includes(s.topic) ? s.topic : TOPICS[0],
      latest: latest(reports),
      reports: reports.map(report),
    });
  }
  return { stories, texts, dropped };
}

/** One country's translated stories, or null when nothing usable came back. */
export async function translateCountry(country, items, { apiKey, model, fetchImpl, now = Date.now(), log = console.log }) {
  const picked = pickInputs(items, now);
  if (picked.length < 3) return null;
  const inputs = new Map(picked.map((it, i) => [`N${i + 1}`, it]));
  const nameOf = (id) => country.outlets.find((o) => o.id === id)?.name ?? id;
  const prompt = `Ország: ${country.name}\n\n${[...inputs].map(([id, it]) => `[${id}] (${nameOf(it.outlet)}) ${it.title}${it.lead ? ` — ${it.lead.slice(0, 260)}` : ""}`).join("\n")}`;
  // A second try when most of the answer had to be dropped, which usually means it was not in Hungarian.
  let checked;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const extraInstruction = attempt === 2 ? "\n\nYour previous answer was not in Hungarian or used wording that is not allowed. Write every title and summary in Hungarian." : "";
    const raw = await generate({ apiKey, model, fetchImpl, prompt, system: PROMPT, schema: SCHEMA, maxOutputTokens: 6144, extraInstruction });
    checked = validateCountry(raw, inputs);
    if (checked.stories.length >= checked.dropped) break;
  }
  const { stories, texts, dropped } = checked;
  if (!stories.length) return null;
  const v = await verifySentences(
    stories.map((s) => ({ text: `${s.titleHu}. ${s.summaryHu ?? ""}`.trim(), refs: [s.base], attributed: false })),
    new Map(stories.map((s) => [s.base, texts.get(s.base)])),
    { apiKey, model, fetchImpl },
  );
  if (!v.ok) return null; // not checked: keep the earlier page and try again next run
  const kept = stories.filter((_, i) => !v.unsupported.has(i)).map(({ base: _base, ...s }) => s);
  log(`  ${country.code}: ${picked.length} headlines -> ${kept.length} stories (${dropped} dropped by checks, ${stories.length - kept.length} by the verification)`);
  return kept.length ? kept : null;
}

/** New stories first, then the earlier ones that are still recent and not about the same articles. */
export function mergeStories(fresh, prev, now = Date.now()) {
  const urls = new Set(fresh.flatMap((s) => s.reports.map((r) => r.url)));
  const old = (prev ?? []).filter((s) => s.titleHu && now - Date.parse(s.latest) < KEEP_MS && !s.reports.some((r) => urls.has(r.url)));
  return [...fresh, ...old].sort((a, b) => b.latest.localeCompare(a.latest)).slice(0, MAX_STORIES);
}

/**
 * Countries to update now: those without a page first, then never-translated ones, then the longest waiting.
 * Among the never-translated the last attempt decides; otherwise a run without AI quota would retry the same countries
 * forever and the rest would never get a page.
 */
export function dueCountries(docs, { max, minAgeMs, now = Date.now() }) {
  const at = (c) => Date.parse(docs.get(c.code)?.translatedAt ?? 0) || 0;
  const tried = (c) => Date.parse(docs.get(c.code)?.generatedAt ?? 0) || 0;
  return COUNTRIES.filter((c) => now - at(c) >= minAgeMs)
    .sort((a, b) => docs.has(a.code) - docs.has(b.code) || at(a) - at(b) || tried(a) - tried(b))
    .slice(0, max);
}

/** Runs `fn` over `list`, at most `n` at a time. */
async function pool(list, n, fn) {
  const out = new Array(list.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (next < list.length) { const i = next++; out[i] = await fn(list[i]); } }));
  return out;
}

async function main() {
  const dir = resolve(process.env.COUNTRIES_DIR ?? join(here, "..", "..", "data", "countries"));
  const onlyAt = process.argv.indexOf("--only");
  const only = onlyAt > 0 ? new Set((process.argv[onlyAt + 1] ?? "").split(",")) : null;
  const apiKey = process.argv.includes("--no-ai") ? "" : (process.env.GEMINI_API_KEY ?? "").trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const now = Date.now();
  const file = (code) => join(dir, `${code}.json`);
  const docs = new Map(COUNTRIES.filter((c) => existsSync(file(c.code))).map((c) => [c.code, JSON.parse(readFileSync(file(c.code), "utf8"))]));

  // Only the countries whose turn it is are fetched: one polite request per outlet a day.
  // Once a day also keeps all countries within about a quarter of the free 500 requests, so the Hungarian news,
  // which runs first, always has enough.
  const due = only
    ? COUNTRIES.filter((c) => only.has(c.code))
    : dueCountries(docs, { max: num(process.env.MAX_COUNTRIES_PER_RUN, 14), minAgeMs: num(process.env.COUNTRY_MIN_AGE_H, 20) * HOUR, now });
  const outlets = due.flatMap((c) => c.outlets);
  const results = new Map((await pool(outlets, 16, async (o) => [o.id, await fetchOutlet(o)])));

  let written = 0;
  let ai = Boolean(apiKey);
  let busy = 0;
  for (const c of due) {
    const rows = c.outlets.map((o) => ({ o, r: results.get(o.id) }));
    const failed = rows.filter(({ r }) => !r.ok || !r.items.length).map(({ o }) => o.id);
    const items = rows.flatMap(({ r }) => r.items);
    if (!items.length) {
      console.log(`  ${c.code}: no feed answered, keeping the previous page`);
      continue;
    }
    const prev = docs.get(c.code);
    let fresh = null;
    if (ai) {
      try {
        fresh = await translateCountry(c, items, { apiKey, model, now });
        busy = 0;
      } catch (e) {
        console.log(`  ${c.code}: ${e.message.slice(0, 160)}`);
        // A bad key ends AI for this run; a busy model only after three countries in a row.
        busy = e instanceof BusyGeminiError ? busy + 1 : 0;
        if (e instanceof FatalGeminiError || busy >= 3) ai = false;
      }
      await new Promise((r) => setTimeout(r, num(process.env.AI_DELAY_MS, 3000)));
    }
    const hasOld = prev?.stories?.some((s) => s.titleHu);
    if (!fresh && hasOld) continue;
    const stories = fresh
      ? mergeStories(fresh, prev?.stories, now)
      : pickInputs(items, now, 16).map((it) => ({ id: storyId(it.url), latest: it.published, reports: [report(it)] })).sort((a, b) => b.latest.localeCompare(a.latest));
    if (!stories.length) continue;
    const iso = new Date(now).toISOString();
    const doc = {
      version: 1,
      code: c.code,
      generatedAt: iso,
      ...(fresh ? { translatedAt: iso, model } : {}),
      outlets: c.outlets.map(({ id, name, home }) => ({ id, name, url: home })),
      failed,
      stories,
    };
    mkdirSync(dir, { recursive: true });
    writeFileSync(file(c.code), JSON.stringify(doc, null, 1) + "\n");
    written++;
  }
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${written > 0}\n`);
  if (process.argv.includes("--print"))
    for (const c of due.filter((x) => existsSync(file(x.code))))
      for (const st of JSON.parse(readFileSync(file(c.code), "utf8")).stories.filter((x) => x.titleHu).slice(0, 6)) console.log(`SHOW ${c.code} | ${st.topic} | ${st.titleHu} | ${st.summaryHu ?? ""} || ${st.reports[0].title} (${st.reports.length})`);
  console.log(`countries: ${due.length} due, ${outlets.length} feeds fetched, ${written} pages updated`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`country news failed: ${e.stack ?? e}`);
    process.exit(1);
  });
}
