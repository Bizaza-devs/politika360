// "3 perc alatt a nap": a short daily summary of the top stories, written by Gemini under the same rules as the
// stories (see gemini.mjs). Each item is one or two sentences about ONE story and cites it (S1, S2, ...). The
// inputs are our own checked write-ups (headline, lede, body) or, for stories not written out, the outlets'
// headlines. The checks: a valid story ref, at most two short sentences, every number present in the cited input,
// no stock phrasing, no loaded words or party labels in our own voice, no long verbatim runs from the outlets'
// headlines; then the same verification call as the stories drops items their input does not support.
//
// It is written once a day (the first run after midnight, Budapest time) and again when the top stories change
// (at least two new stories among the top five, at most every two hours). Otherwise the previous one is kept.
import { bannedHit, BusyGeminiError, COPY_RUN, FatalGeminiError, findCopiedRun, generate, ownVoiceHit, sentenceProblem, STYLE_RULES, StyleError, verifySentences } from "./gemini.mjs";

/** Bumped when the daily format changes; an older one is rewritten. */
export const DAILY_VERSION = 1;
export const MAX_ITEMS = 7;
export const MIN_ITEMS = 5;
const MAX_WORDS_PER_ITEM = 45;
const REFRESH_GAP_MS = 2 * 3600e3;
const TOP_N = 5;

export const DAILY_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      minItems: 1,
      maxItems: MAX_ITEMS,
      items: {
        type: "object",
        properties: {
          ref: { type: "string", description: 'The one S id of the story this item is about, e.g. "S2".' },
          text: { type: "string", description: "One or two short Hungarian sentences, at most 40 words." },
        },
        required: ["ref", "text"],
      },
    },
  },
  required: ["items"],
};

export const DAILY_PROMPT = `You write "3 perc alatt a nap" for Politika360, a neutral Hungarian political news site for 16-25 year olds:
the day's top stories in about three minutes. You get up to eight stories (S1, S2, ...), most important first. Each
is either our own checked write-up or, marked [címek], only the headlines outlets gave it. Write in Hungarian.

Return 5-7 items (fewer only if there are fewer stories), in the order of the inputs. Each item:
- is about exactly ONE story: ref = its S id; never combine stories, never two items about one story;
- is one or two short sentences, at most 40 words: who did what, and why it matters only if the input says so;
- says only what that input states: no details, numbers, dates, reactions, motives or context that are not there;
- for a [címek] story, only what the headlines share; attribute a claim to the outlet if only one headline makes it.

STYLE: ${STYLE_RULES}

NEUTRALITY: plain facts in our own voice. No evaluative or loaded words ("botrány", "történelmi", "példátlan"), no
predictions, no advice on whom to vote for. Attribute statements by politicians, parties or governments to them.
Name parties, never label them ("szélsőjobboldali", "populista"). Never label an outlet politically.
Paraphrase; never copy more than five consecutive words from an input.`;

const tz = "Europe/Budapest";
/** The calendar day in Budapest, "2026-12-09". */
export const dayKey = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d));

const written = (s) => (s.ai && s.ai.v >= 2 && Array.isArray(s.ai.body) ? s.ai : null);

/**
 * Coverage score shared with the landing page: how many outlets reported a story, with world stories counting
 * a fifth (that group has many more outlets), so a world story leads only when it is clearly more covered than the Hungarian and EU ones. A written-out
 * story gets a bonus: it has checked text to summarise.
 */
export const dailyScore = (s) => s.reports.length * (s.group === "world" ? 0.2 : 1) + (written(s) ? 2 : 0);

/**
 * The stories for today's summary: from the last 24 hours (48 if that leaves fewer than MIN_ITEMS), written out or
 * covered by at least two outlets (an EU institution's own release counts alone), best score first.
 */
export function pickDailyStories(stories, now = new Date(), max = MAX_ITEMS + 1) {
  const ok = (s) => written(s) || s.reports.length >= 2 || s.group === "eu";
  const within = (h) => stories.filter((s) => ok(s) && Date.parse(s.latest) >= +now - h * 3600e3);
  const pool = within(24).length >= MIN_ITEMS ? within(24) : within(48);
  return [...pool].sort((a, b) => dailyScore(b) - dailyScore(a) || b.latest.localeCompare(a.latest)).slice(0, max);
}

const isOfficial = (s) => s.group === "eu";

/** Numbered inputs: S1..Sn, each our checked text or, for a story not written out, its headlines. */
export function dailyInputs(stories) {
  const inputs = new Map();
  const byRef = new Map();
  stories.forEach((s, i) => {
    const ref = `S${i + 1}`;
    const ai = written(s);
    inputs.set(ref, ai ? [ai.headline, ai.lede, ...ai.body].join(" ") : s.reports.map((r) => r.title).join(" | "));
    byRef.set(ref, s);
  });
  const prompt = [...inputs.entries()]
    .map(([ref, text]) => {
      const s = byRef.get(ref);
      const tags = [written(s) ? "" : "[címek]", isOfficial(s) ? "[hivatalos forrás]" : ""].filter(Boolean).join(" ");
      return `[${ref}]${tags ? ` ${tags}` : ""} ${text}`;
    })
    .join("\n\n");
  return { inputs, byRef, prompt: `A nap történetei, fontossági sorrendben:\n\n${prompt}` };
}

const clean = (s) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");
const sentenceCount = (t) => t.split(/(?<=[.!?…])\s+(?=[A-ZÁÉÍÓÖŐÚÜŰ„"])/u).filter(Boolean).length;
const wordCount = (t) => t.split(/\s+/).filter(Boolean).length;

/**
 * Checks the model's items against their inputs. Items failing a check are dropped and counted; stock phrasing or
 * loaded wording in our voice throws a StyleError (worth one rewrite) unless `lastAttempt`, when those are dropped.
 * Throws when fewer than `min` items remain.
 */
export function validateDaily(raw, { inputs, byRef }, { lastAttempt = false, min = MIN_ITEMS } = {}) {
  if (!raw || !Array.isArray(raw.items)) throw new Error("no items");
  const used = new Set();
  const items = [];
  const reasons = {};
  const drop = (why) => (reasons[why] = (reasons[why] ?? 0) + 1);
  const style = [];
  for (const it of raw.items.slice(0, MAX_ITEMS)) {
    const ref = clean(it?.ref);
    const text = clean(it?.text);
    if (!text) {
      drop("empty");
      continue;
    }
    if (!inputs.has(ref)) {
      drop("no valid source");
      continue;
    }
    if (used.has(ref)) {
      drop("second item about one story");
      continue;
    }
    if (sentenceCount(text) > 2 || wordCount(text) > MAX_WORDS_PER_ITEM) {
      drop("too long");
      continue;
    }
    const problem = sentenceProblem({ text, refs: [ref] }, inputs, /^S\d+$/);
    if (problem) {
      drop(problem.replace(/ \(.*\)$/, ""));
      continue;
    }
    const story = byRef.get(ref);
    if (findCopiedRun(text, story.reports.map((r) => r.title), Math.min(COPY_RUN, 8))) {
      drop("copied wording");
      continue;
    }
    const hit = bannedHit(text) ?? ownVoiceHit(text);
    if (hit) {
      if (!lastAttempt) style.push(`"${hit}"`);
      drop("style");
      continue;
    }
    used.add(ref);
    items.push({ ref, text });
  }
  if (style.length) throw new StyleError(style.join(", "));
  if (items.length < min) throw new Error(`only ${items.length} usable items (${Object.entries(reasons).map(([k, n]) => `${k}: ${n}`).join(", ") || "none dropped"})`);
  const dropped = Object.values(reasons).reduce((a, n) => a + n, 0);
  return { items, dropped, reasons };
}

const toItem = (byRef) => ({ ref, text }) => {
  const s = byRef.get(ref);
  return { text, storyId: s.id, url: s.reports[0]?.url ?? "" };
};

/**
 * Writes the summary from the picked stories: up to two generation calls (the second gets the reason the first was
 * rejected), then the verification call. Returns the daily object, or null when too little survives.
 */
export async function writeDaily(stories, { apiKey, model, fetchImpl, now = new Date(), log = console.log, verify = true }) {
  if (!stories.length) return null;
  const { inputs, byRef, prompt } = dailyInputs(stories);
  const min = Math.min(MIN_ITEMS, stories.length);
  const primary = new Set([...byRef.entries()].filter(([, s]) => isOfficial(s)).map(([ref]) => ref));
  let extra = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const raw = await generate({ apiKey, model, prompt, system: DAILY_PROMPT, schema: DAILY_SCHEMA, extraInstruction: extra, maxOutputTokens: 2048, fetchImpl });
      const { items, dropped } = validateDaily(raw, { inputs, byRef }, { lastAttempt: attempt === 2, min });
      let kept = items;
      let verified = false;
      if (verify) {
        const v = await verifySentences(items.map((i) => ({ text: i.text, refs: [i.ref], attributed: false })), inputs, { apiKey, model, fetchImpl, primary });
        verified = v.ok;
        kept = items.filter((_, i) => !v.unsupported.has(i));
        if (kept.length < min) {
          log(`  daily: only ${kept.length} of ${items.length} items supported by their stories, keeping the previous summary`);
          return null;
        }
      }
      log(`  daily: ok, ${kept.length} items (${dropped} dropped by checks, ${items.length - kept.length} by the verification)`);
      return {
        v: DAILY_VERSION,
        date: dayKey(now),
        generatedAt: new Date(now).toISOString(),
        model,
        minutes: 3,
        items: kept.map(toItem(byRef)),
        basedOn: stories.map((s) => s.id),
        check: { items: items.length + dropped, dropped: dropped + items.length - kept.length, verified },
      };
    } catch (e) {
      if (e instanceof FatalGeminiError) throw e;
      if (e instanceof BusyGeminiError) {
        log(`  daily: skipped, the model is busy`);
        return null;
      }
      log(`  daily: attempt ${attempt} rejected: ${e.message}`);
      extra =
        e instanceof StyleError
          ? `\n\nYour previous answer used ${e.message}. Rewrite those items as plain facts.`
          : `\n\nYour previous answer was rejected (${e.message.slice(0, 160)}). Fix that.`;
    }
  }
  return null;
}

/**
 * Why the summary should be (re)written now, or null to keep `prev`: none yet, an older format, a new day, or at
 * least two new stories among the top five (at most every two hours).
 */
export function needsDaily(prev, picked, now = new Date()) {
  if (!prev || prev.v !== DAILY_VERSION || !Array.isArray(prev.items)) return "none yet";
  if (prev.date !== dayKey(now)) return "new day";
  const before = new Set((prev.basedOn ?? []).slice(0, TOP_N));
  const fresh = picked.slice(0, TOP_N).filter((s) => !before.has(s.id)).length;
  if (fresh >= 2 && +now - Date.parse(prev.generatedAt) >= REFRESH_GAP_MS) return "top stories changed";
  return null;
}

/**
 * The summary for this run: a new one when needsDaily says so and the AI works, otherwise the previous one. Never
 * throws: a failed summary must not stop the stories from being published.
 */
export async function updateDaily(prev, stories, { apiKey, model, now = new Date(), fetchImpl, log = console.log } = {}) {
  const keep = prev ?? null;
  if (!apiKey) return keep;
  const picked = pickDailyStories(stories, now);
  const reason = needsDaily(prev, picked, now);
  if (!reason) return keep;
  if (picked.length < 3) {
    log(`  daily: only ${picked.length} stories to summarise, keeping the previous summary`);
    return keep;
  }
  log(`pipeline: writing "3 perc alatt a nap" (${reason}) from ${picked.length} stories`);
  try {
    return (await writeDaily(picked, { apiKey, model, fetchImpl, now, log })) ?? keep;
  } catch (e) {
    log(`  daily: failed (${e.message?.slice(0, 160)}), keeping the previous summary`);
    return keep;
  }
}
