// Politika360 news pipeline: fetch -> filter -> group into stories -> Gemini write-ups -> data/articles.json
//
// Usage:  node src/run.mjs [--no-ai]
// Env:    GEMINI_API_KEY   (optional; without it the stories keep their earlier AI text and new ones get none)
//         GEMINI_MODEL     (default: see gemini.mjs)
//         MAX_AI_PER_RUN   (default 10)   new Gemini write-ups per run, keeps cost, run time and rate limits low
//         MAX_AI_CATCHUP   (default 12)   the same while any written story still has an older AI_VERSION
//         ARTICLES_PATH    (default ../data/articles.json)
//         ARCHIVE_DIR      (default: archive/ next to ARTICLES_PATH) monthly story archive, see archive.mjs
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { GROUPS, OUTLETS } from "./outlets.mjs";
import { fetchOutlet, guessCategory, isRelevant } from "./feeds.mjs";
import { cluster, rank, storyId } from "./cluster.mjs";
import { AI_VERSION, DEFAULT_MODEL, explainStory, FatalGeminiError } from "./gemini.mjs";
import { gatherBackground } from "./background.mjs";
import { updateDaily } from "./daily.mjs";
import { archiveFeed } from "./archive.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(process.env.ARTICLES_PATH ?? join(here, "..", "..", "data", "articles.json"));
const WINDOW_MS = 48 * 3600e3;
const num = (v, d) => (Number.isFinite(Number(v)) && v !== "" && v != null ? Number(v) : d);

/** Joins fresh clusters with the previous file: stable ids, first-seen time and earlier AI text carry over. */
export function mergeWithPrevious(clusters, prev, now = new Date().toISOString(), group = "hu") {
  const prevByUrl = new Map();
  for (const s of prev?.stories ?? []) for (const r of s.reports) prevByUrl.set(r.url, s);
  const used = new Set();
  return clusters.map((c) => {
    const reports = c.items.map(({ outlet, title, url, published, lead, author }) => ({ outlet, title, url, published, lead, ...(author ? { author } : {}) }));
    const old = reports.map((r) => prevByUrl.get(r.url)).find((s) => s && !used.has(s.id));
    const id = old?.id ?? storyId(reports[0].url);
    used.add(id);
    return {
      id,
      group,
      title: reports[0].title, // the earliest report's headline; the others are listed as "also reported by"
      latest: c.latest,
      firstSeen: old?.firstSeen ?? now,
      reports,
      ...(old?.ai ? { ai: old.ai } : {}),
    };
  });
}

/** True when a story has no current AI text, or at least two more sources have covered it since. */
const needsAi = (s) => !s.ai || s.ai.v !== AI_VERSION || s.reports.length >= (s.ai.basedOn ?? 0) + 2;

/**
 * Stories that should get a (new) write-up, from the top of each group and covered by enough sources. Groups take turns by
 * weight (Hungarian 2, EU 1, world 1), so every section gets written-out stories;
 * within a group, never-explained stories come first.
 */
export function pickForAi(stories, { max, groups = GROUPS }) {
  const queues = Object.entries(groups).map(([g, cfg]) => ({
    weight: cfg.weight ?? 1,
    list: stories
      .filter((s) => (s.group ?? "hu") === g)
      .slice(0, cfg.aiTop)
      .filter((s) => s.reports.length >= (cfg.minReports ?? 1))
      .filter(needsAi)
      .sort((a, b) => Number(Boolean(a.ai)) - Number(Boolean(b.ai))),
  }));
  const out = [];
  while (out.length < max && queues.some((q) => q.list.length)) {
    for (const q of queues) for (let i = 0; i < q.weight && q.list.length && out.length < max; i++) out.push(q.list.shift());
  }
  return out;
}

/**
 * New write-ups this run: MAX_AI_PER_RUN (10), or MAX_AI_CATCHUP (12) while a written story still has an older AI
 * version, so the old text is replaced within a run or two.
 */
export function aiBudget(stories, env = process.env) {
  const behind = stories.some((s) => s.ai && s.ai.v !== AI_VERSION);
  return behind ? num(env.MAX_AI_CATCHUP, 12) : num(env.MAX_AI_PER_RUN, 10);
}

const publicStory = ({ reports, ai, ...s }) => ({
  ...s,
  category: ai?.category ?? guessCategory(s.title, s.group),
  reports: reports.map(({ lead, ...r }) => r), // leads are AI input only, never published
  ...(ai ? { ai } : {}),
});

async function main() {
  const noAi = process.argv.includes("--no-ai");
  const apiKey = noAi ? "" : (process.env.GEMINI_API_KEY ?? "").trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : null;
  const maxAi = aiBudget(prev?.stories ?? []);
  const now = new Date();

  const results = await Promise.all(OUTLETS.map(async (o) => ({ o, r: await fetchOutlet(o) })));
  const failed = results.filter(({ r }) => !r.ok).map(({ o, r }) => ({ id: o.id, error: r.error }));
  if (failed.length === OUTLETS.length) {
    console.log("pipeline: every outlet failed (network down?), keeping the previous file unchanged");
    return;
  }

  const seen = new Set();
  const stories = [];
  let headlines = 0;
  for (const [group, cfg] of Object.entries(GROUPS)) {
    const items = results
      .filter(({ o }) => o.group === group)
      .flatMap(({ r }) => r.items)
      .filter((it) => {
        const t = Date.parse(it.published);
        return t > now - WINDOW_MS && t < +now + 3600e3 && !seen.has(it.url) && seen.add(it.url);
      })
      .filter((it) => isRelevant(it, group));
    headlines += items.length;
    stories.push(
      ...mergeWithPrevious(cluster(items), prev, now.toISOString(), group)
        .sort((a, b) => rank(b, +now) - rank(a, +now))
        .slice(0, cfg.maxStories),
    );
  }

  let made = 0;
  if (apiKey) {
    const outletName = (id) => OUTLETS.find((o) => o.id === id)?.name.replace(/­/g, "") ?? id;
    const todo = pickForAi(stories, { max: maxAi });
    console.log(`pipeline: asking ${model} about ${todo.length} stories`);
    const wikiCache = new Map();
    for (const s of todo) {
      try {
        const texts = s.reports.flatMap((r) => [r.title, r.lead ?? ""]);
        const background = await gatherBackground(texts, { cache: wikiCache });
        const ai = await explainStory(s, { apiKey, model, outletName, background });
        if (ai) {
          s.ai = { ...ai, model, generatedAt: new Date().toISOString(), basedOn: s.reports.length };
          made++;
        }
      } catch (e) {
        if (!(e instanceof FatalGeminiError)) throw e;
        console.log(`pipeline: stopping AI for this run: ${e.message}`);
        break;
      }
      await new Promise((r) => setTimeout(r, num(process.env.AI_DELAY_MS, 3000)));
    }
  } else {
    console.log(`pipeline: no AI this run (${noAi ? "--no-ai" : "GEMINI_API_KEY not set"}); earlier write-ups are kept`);
  }

  const doc = {
    version: 2,
    generatedAt: now.toISOString(),
    windowHours: WINDOW_MS / 3600e3,
    outlets: OUTLETS.map(({ id, name, home, group }) => ({ id, name, url: home, group })),
    failed,
    stories: stories.map(publicStory),
  };
  // "3 perc alatt a nap": rewritten once a day and when the top stories change, otherwise carried over (daily.mjs).
  const daily = await updateDaily(prev?.daily, doc.stories, { apiKey, model, now });
  if (daily) doc.daily = daily;

  const comparable = (d) => JSON.stringify({ failed: d?.failed, stories: d?.stories, daily: d?.daily });
  const archived = archiveFeed(doc, { dir: process.env.ARCHIVE_DIR ?? join(dirname(OUT), "archive") }); // see archive.mjs
  const changed = archived.length > 0 || comparable(doc) !== comparable(prev);
  if (changed) {
    mkdirSync(dirname(OUT), { recursive: true });
    writeFileSync(OUT, JSON.stringify(doc, null, 1) + "\n");
  }
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);

  const byGroup = Object.keys(GROUPS)
    .map((g) => `${g} ${doc.stories.filter((s) => s.group === g).length}`)
    .join(", ");
  const withAi = doc.stories.filter((s) => s.ai).length;
  console.log(
    `pipeline: ${headlines} headlines -> ${doc.stories.length} stories (${byGroup}; ${withAi} written out, ${made} new); ` +
      `failed sources: ${failed.map((f) => `${f.id} (${f.error})`).join(", ") || "none"}; ` +
      (changed ? `wrote ${OUT}` : "no changes, file left as is") +
      (archived.length ? `; archive: ${archived.join(", ")}` : ""),
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`pipeline failed: ${e.stack ?? e}`);
    process.exit(1);
  });
}
