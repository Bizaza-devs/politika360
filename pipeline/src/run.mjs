// Politika360 news pipeline: fetch -> filter -> group into stories -> Gemini explanations -> data/articles.json
//
// Usage:  node src/run.mjs [--no-ai]
// Env:    GEMINI_API_KEY   (optional; without it the stories keep their earlier AI text and new ones get none)
//         GEMINI_MODEL     (default: see gemini.mjs)
//         MAX_AI_PER_RUN   (default 12)   new Gemini explanations per run, keeps cost and rate limits low
//         AI_TOP_STORIES   (default 26)   only the stories the site shows get explanations
//         ARTICLES_PATH    (default ../data/articles.json)
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { OUTLETS } from "./outlets.mjs";
import { fetchOutlet, isPolitical } from "./feeds.mjs";
import { cluster, rank, storyId } from "./cluster.mjs";
import { DEFAULT_MODEL, explainStory, FatalGeminiError } from "./gemini.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(process.env.ARTICLES_PATH ?? join(here, "..", "..", "data", "articles.json"));
const WINDOW_MS = 48 * 3600e3;
const MAX_STORIES = 60;
const num = (v, d) => (Number.isFinite(Number(v)) && v !== "" && v != null ? Number(v) : d);

/** Joins fresh clusters with the previous file: stable ids, first-seen time and earlier AI text carry over. */
export function mergeWithPrevious(clusters, prev, now = new Date().toISOString()) {
  const prevByUrl = new Map();
  for (const s of prev?.stories ?? []) for (const r of s.reports) prevByUrl.set(r.url, s);
  const used = new Set();
  return clusters.map((c) => {
    const reports = c.items.map(({ outlet, title, url, published, lead }) => ({ outlet, title, url, published, lead }));
    const old = reports.map((r) => prevByUrl.get(r.url)).find((s) => s && !used.has(s.id));
    const id = old?.id ?? storyId(reports[0].url);
    used.add(id);
    return {
      id,
      title: reports[0].title, // the earliest report's headline; the others are listed as "also reported by"
      latest: c.latest,
      firstSeen: old?.firstSeen ?? now,
      reports,
      ...(old?.ai ? { ai: old.ai } : {}),
    };
  });
}

/** Stories that should get a (new) explanation, best first: never explained before, then by rank. */
export function pickForAi(stories, { top, max }) {
  return stories
    .slice(0, top)
    .filter((s) => !s.ai || s.reports.length >= (s.ai.basedOn ?? 0) + 2)
    .sort((a, b) => Number(Boolean(a.ai)) - Number(Boolean(b.ai)))
    .slice(0, max);
}

const publicStory = ({ reports, ai, ...s }) => ({
  ...s,
  ...(ai?.category ? { category: ai.category } : {}),
  reports: reports.map(({ lead, ...r }) => r), // leads are AI input only, never published
  ...(ai ? { ai } : {}),
});

async function main() {
  const noAi = process.argv.includes("--no-ai");
  const apiKey = noAi ? "" : (process.env.GEMINI_API_KEY ?? "").trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const maxAi = num(process.env.MAX_AI_PER_RUN, 12);
  const topAi = num(process.env.AI_TOP_STORIES, 26);
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : null;
  const now = new Date();

  const results = await Promise.all(OUTLETS.map(async (o) => ({ o, r: await fetchOutlet(o) })));
  const failed = results.filter(({ r }) => !r.ok).map(({ o, r }) => ({ id: o.id, error: r.error }));
  if (failed.length === OUTLETS.length) {
    console.log("pipeline: every outlet failed (network down?), keeping the previous file unchanged");
    return;
  }

  const seen = new Set();
  const items = results
    .flatMap(({ r }) => r.items)
    .filter((it) => {
      const t = Date.parse(it.published);
      return t > now - WINDOW_MS && t < +now + 3600e3 && !seen.has(it.url) && seen.add(it.url);
    })
    .filter(isPolitical);

  const stories = mergeWithPrevious(cluster(items), prev, now.toISOString())
    .sort((a, b) => rank(b, +now) - rank(a, +now))
    .slice(0, MAX_STORIES);

  let made = 0;
  if (apiKey) {
    const outletName = (id) => OUTLETS.find((o) => o.id === id)?.name.replace(/­/g, "") ?? id;
    const todo = pickForAi(stories, { top: topAi, max: maxAi });
    console.log(`pipeline: asking ${model} about ${todo.length} stories`);
    for (const s of todo) {
      try {
        const ai = await explainStory(s, { apiKey, model, outletName });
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
    console.log(`pipeline: no AI this run (${noAi ? "--no-ai" : "GEMINI_API_KEY not set"}); earlier explanations are kept`);
  }

  const doc = {
    version: 1,
    generatedAt: now.toISOString(),
    windowHours: WINDOW_MS / 3600e3,
    outlets: OUTLETS.map(({ id, name, home }) => ({ id, name, url: home })),
    failed,
    stories: stories.map(publicStory),
  };

  const comparable = (d) => JSON.stringify({ failed: d?.failed, stories: d?.stories });
  const changed = comparable(doc) !== comparable(prev);
  if (changed) {
    mkdirSync(dirname(OUT), { recursive: true });
    writeFileSync(OUT, JSON.stringify(doc, null, 1) + "\n");
  }
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);

  const withAi = doc.stories.filter((s) => s.ai).length;
  console.log(
    `pipeline: ${items.length} political headlines -> ${doc.stories.length} stories (${withAi} with AI text, ${made} new); ` +
      `failed outlets: ${failed.map((f) => `${f.id} (${f.error})`).join(", ") || "none"}; ` +
      (changed ? `wrote ${OUT}` : "no changes, file left as is"),
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(`pipeline failed: ${e.stack ?? e}`);
    process.exit(1);
  });
}
