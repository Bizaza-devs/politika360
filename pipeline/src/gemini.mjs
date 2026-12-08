// Neutral story descriptions and key-term explanations generated with the Gemini API.
//
// The API key is read ONLY from the GEMINI_API_KEY environment variable (a GitHub Actions secret
// in CI). It is sent in a request header, never logged and never written to any output file.

export const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const API_BASE = process.env.GEMINI_API_BASE ?? "https://generativelanguage.googleapis.com/v1beta";

export const CATEGORIES = ["Magyarország", "EU", "Világ"];

/** Bumped when the output format changes; stories with an older version are re-explained. */
export const AI_VERSION = 4;

// The output contract. Kept flat and small so the API's constrained decoding accepts it.
export const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    category: { type: "string", enum: CATEGORIES, description: "Where the story happens." },
    headline: { type: "string", description: "Neutral Hungarian headline in your own words, at most 110 characters." },
    lede: { type: "string", description: "1-2 Hungarian sentences: the core of the story." },
    body: {
      type: "array",
      items: { type: "string", description: "One full paragraph: 5-7 sentences, 110-150 words." },
      minItems: 7,
      maxItems: 9,
      description: "7-9 Hungarian paragraphs of 110-150 words each (800-1100 words in total), following the section plan.",
    },
    subheads: {
      type: "array",
      items: { type: "string" },
      minItems: 6,
      maxItems: 10,
      description: "One entry per body paragraph, same order: a short Hungarian subheading shown before that paragraph, or \"\". 2-4 non-empty, never on the first paragraph.",
    },
    notes: {
      type: "array",
      items: { type: "string" },
      minItems: 6,
      maxItems: 10,
      description: "One note per body paragraph, same order: what that paragraph means and why it matters, in 1-2 plain sentences.",
    },
    why: { type: "string", description: "Miért fontos? 1-2 neutral sentences on whom or what this affects." },
    terms: {
      type: "array",
      minItems: 2,
      maxItems: 5,
      items: {
        type: "object",
        properties: {
          term: { type: "string", description: "The term in its dictionary form, in Hungarian." },
          surface: { type: "string", description: "The exact form in which the term appears in body, copied character for character." },
          explanation: { type: "string", description: "What the term means in general: 1-2 plain Hungarian sentences." },
          inContext: { type: "string", description: "What the term means in this story: 1 Hungarian sentence." },
          example: { type: "string", description: "One everyday Hungarian example sentence, or an empty string." },
        },
        required: ["term", "surface", "explanation", "inContext", "example"],
      },
    },
  },
  required: ["category", "headline", "lede", "body", "subheads", "notes", "why", "terms"],
};

export const SYSTEM_PROMPT = `You write for Politika360, a Hungarian political news explainer for 16-25 year olds.
You get the headlines and short leads that several news sources published about ONE story.
Some inputs may be in English: always write in Hungarian. Return JSON that follows the schema.

Write the story out as a neutral news article in your own words:
- headline: a factual headline, no clickbait, no loaded words.
- lede: the core of the story in 1-2 sentences.
- body: an explainer-style article of 800-1100 words in 7-9 paragraphs. EVERY paragraph is 5-7 full sentences,
  110-150 words; a 2-3 sentence paragraph is too short. Follow this section plan, one paragraph each:
  1. Mi történt: the event, with who, what, when and where as far as the inputs say.
  2. Részletek: what the sources add, attributed to each source.
  3. Kik a szereplők: the actors and their roles in general terms (office, institution, party), neutrally.
  4. Mit mondanak a felek: each side's stated position, attributed, with equal weight and length.
  5. Hogyan működik: the institution, law or procedure behind it, explained for a 16-25 year old.
  6. Előzmények: what led up to this, in general terms that are not disputed.
  7. Mi jön most: the next steps the inputs mention, or how such a procedure usually continues.
  8. (optional) Mi nem tudható még: open questions, said plainly, without speculation.
  9. (optional) Kit érint: whom it affects, in neutral terms.
  Count your words before answering: lede and body together must reach at least 800 words.
- subheads: 2-4 short, plain subheadings (at most 6 words, no questions or wordplay) that split the article into
  scannable parts, e.g. "Mi történt?", "Mit mondanak a felek?", "A háttér", "Mi jön most?". "" for the other paragraphs.
- Facts about the event must come from the inputs only. Do not add numbers, names, dates or claims that are not in the inputs.
  Reach the length with attribution, the sources' differing framings and general background, never with invented
  detail, speculation or repetition. If the inputs are thin, spend more words on how the institution or procedure
  works and on the general background, and say plainly what is not yet known.
- If sources report different claims or framings, attribute them ("a(z) X szerint ..., a(z) Y szerint ...") with equal weight and length.
- Attribute statements by politicians, parties or governments to them; never state a contested claim as fact.
- No evaluative or loaded words (e.g. botrányos, sikeres, hatalmas, kínos), no opinions, no predictions, no advice on whom to vote for.
- Paraphrase. Never copy a sequence of more than five consecutive words from any input.

notes: for each body paragraph, in the same order, 1-2 plain sentences that help a young reader understand it:
what it means and why it matters. You may use general, uncontroversial background knowledge
(how an institution or procedure works), but no new facts about this event.

why: 1-2 neutral sentences on whom or what the story affects.
notes and why follow the same neutrality rules as the body: no value judgements (e.g. "jelentős veszteség",
"fontos lépés"), no emotional phrasing, no speculation about consequences.

terms: 2-5 political, legal, economic or institutional terms used in body that a 16-25 year old may not know.
Not people, not parties. "surface" must be copied exactly from body so it can be highlighted there.
- explanation: what the term means in general. inContext: what it means in this story.
- example: one short everyday example, or "".`;

/** Builds the user message: source name, headline and lead for every report. */
export function buildPrompt(story, outletName) {
  const lines = story.reports.map((r, i) => {
    const lead = r.lead && r.lead !== r.title ? `\n   Bevezető: ${r.lead}` : "";
    return `${i + 1}. ${outletName(r.outlet)}: ${r.title}${lead}`;
  });
  return `Források ugyanarról a történetről:\n${lines.join("\n")}`;
}

// ---------- verbatim-copy guard ----------

const words = (s) =>
  s
    .toLocaleLowerCase("hu")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

/**
 * Returns the first run of `n` consecutive words that appears both in `output` and in any of
 * `sources`, or null. Used to reject AI text that copies the outlets' wording.
 */
export function findCopiedRun(output, sources, n = 8) {
  const grams = new Set();
  for (const src of sources) {
    const w = words(src);
    for (let i = 0; i + n <= w.length; i++) grams.add(w.slice(i, i + n).join(" "));
  }
  const w = words(output);
  for (let i = 0; i + n <= w.length; i++) {
    const g = w.slice(i, i + n).join(" ");
    if (grams.has(g)) return g;
  }
  return null;
}

// ---------- validation ----------

// Length bounds for what the reader reads (lede + body). The prompt asks for 800-1100 words; the checks leave
// some slack so a slightly short or long answer is kept instead of paying for a retry. On the last attempt a
// shorter, otherwise valid story is kept (LAST_MIN_WORDS) rather than leaving the story unwritten.
export const MIN_WORDS = 700;
export const LAST_MIN_WORDS = 450;
export const MAX_WORDS = 1400;
export const MAX_PARAGRAPHS = 10;

const clean = (s) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");
const wordCount = (arr) => arr.join(" ").split(/\s+/).filter(Boolean).length;

/** Finds `surface` in the paragraphs (exact, then case-insensitive) and returns the text as written there. */
function locate(surface, body) {
  if (!surface) return "";
  for (const p of body) if (p.includes(surface)) return surface;
  const needle = surface.toLocaleLowerCase("hu");
  for (const p of body) {
    const i = p.toLocaleLowerCase("hu").indexOf(needle);
    if (i >= 0) return p.slice(i, i + surface.length);
  }
  return "";
}

/** The answer was valid apart from its length: worth one "expand (or shorten) this" retry. */
export class LengthError extends Error {}

/** Checks and normalises the model output; throws with a reason when it is unusable. */
export function validate(raw, sources, { minWords = MIN_WORDS } = {}) {
  if (!raw || typeof raw !== "object") throw new Error("not an object");
  const category = CATEGORIES.includes(raw.category) ? raw.category : "Magyarország";
  const headline = clean(raw.headline);
  if (headline.length < 15 || headline.length > 160) throw new Error(`bad headline length (${headline.length})`);
  const lede = clean(raw.lede);
  if (lede.split(/\s+/).length < 8) throw new Error("lede too short");
  const body = (Array.isArray(raw.body) ? raw.body : []).map(clean).filter((p) => p.length >= 20).slice(0, MAX_PARAGRAPHS);
  const words = wordCount([lede, ...body]);
  if (body.length < 5 || words < minWords)
    throw new LengthError(`too short (${body.length} paragraphs, ${words} words in lede and body; write 7-9 paragraphs of 110-150 words, 800-1100 in total)`);
  if (words > MAX_WORDS) throw new LengthError(`too long (${words} words in lede and body; at most 1100)`);
  const rawNotes = Array.isArray(raw.notes) ? raw.notes.map(clean) : [];
  const notes = body.map((_, i) => rawNotes[i] ?? "");
  // Subheadings: short, aligned with body; never before the first paragraph.
  const rawSubs = Array.isArray(raw.subheads) ? raw.subheads.map(clean) : [];
  const subheads = body.map((_, i) => (i > 0 && rawSubs[i] && rawSubs[i].length <= 60 ? rawSubs[i].replace(/[.:]$/, "") : ""));
  const why = clean(raw.why);

  const seen = new Set();
  const terms = (Array.isArray(raw.terms) ? raw.terms : [])
    .map((t) => ({
      term: clean(t?.term),
      surface: locate(clean(t?.surface) || clean(t?.term), body),
      explanation: clean(t?.explanation),
      inContext: clean(t?.inContext),
      example: clean(t?.example),
    }))
    .filter((t) => t.term.length >= 2 && t.term.length <= 60 && t.explanation.length >= 15)
    .filter((t) => {
      const k = t.term.toLocaleLowerCase("hu");
      return seen.has(k) ? false : seen.add(k);
    })
    .slice(0, 5)
    .map((t) => Object.fromEntries(Object.entries(t).filter(([, v]) => v !== "")));
  if (terms.length === 0) throw new Error("no usable terms");

  const allText = [headline, lede, ...body, ...subheads, ...notes, why, ...terms.flatMap((t) => [t.explanation, t.inContext ?? "", t.example ?? ""])].join("\n");
  const copied = findCopiedRun(allText, sources);
  if (copied) throw new Error(`copies source wording: "${copied}"`);
  return { v: AI_VERSION, category, headline, lede, body, ...(subheads.some(Boolean) ? { subheads } : {}), notes, ...(why ? { why } : {}), terms };
}

// ---------- API call ----------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Errors that make every further call pointless (bad key, unknown model): the run stops using AI. */
export class FatalGeminiError extends Error {}

// Set when the endpoint rejects `responseJsonSchema`; later calls then put the schema in the prompt.
let schemaInPrompt = false;

/** One generateContent call with structured JSON output; retries on 429 and 5xx with backoff. */
export async function generate({ apiKey, model, prompt, extraInstruction = "", fetchImpl = fetch, maxAttempts = 4 }) {
  const body = () => ({
    systemInstruction: {
      parts: [
        {
          text:
            SYSTEM_PROMPT +
            (schemaInPrompt ? `\n\nReturn only JSON matching this JSON Schema:\n${JSON.stringify(RESPONSE_SCHEMA)}` : "") +
            extraInstruction,
        },
      ],
    },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      // A cost cap: an 800-1100 word story with notes and terms is about 4 000-5 000 tokens of JSON.
      maxOutputTokens: 8192,
      responseMimeType: "application/json",
      ...(schemaInPrompt ? {} : { responseJsonSchema: RESPONSE_SCHEMA }),
    },
  });
  for (let attempt = 1; ; attempt++) {
    const res = await fetchImpl(`${API_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body()),
    });
    if (res.ok) {
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      if (!text) throw new Error(`empty response (finishReason: ${data?.candidates?.[0]?.finishReason ?? "none"})`);
      return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    }
    const retryable = res.status === 429 || res.status >= 500;
    // Only the status and the API's own message are surfaced; the request (and key) never is.
    const detail = (await res.text().catch(() => "")).slice(0, 300).replace(/\s+/g, " ");
    if (res.status === 400 && !schemaInPrompt && /responseJsonSchema|response_json_schema|Unknown name/i.test(detail)) {
      schemaInPrompt = true;
      continue;
    }
    if (res.status === 401 || res.status === 403 || res.status === 404 || /API[_ ]KEY/i.test(detail)) {
      throw new FatalGeminiError(`Gemini HTTP ${res.status}: ${detail}`);
    }
    if (!retryable || attempt >= maxAttempts) throw new Error(`Gemini HTTP ${res.status}: ${detail}`);
    const retryAfter = Number(res.headers.get("retry-after"));
    await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 2000 * 2 ** attempt);
  }
}

/**
 * Explains one story, in up to three calls. An invalid answer (e.g. copied source wording) is retried with the
 * reason as an extra instruction. An answer that is only too short or too long is sent back to be expanded or
 * tightened, which works much better than asking again from scratch. The last attempt keeps a shorter story
 * (LAST_MIN_WORDS) instead of none. Returns null when every attempt fails.
 */
export async function explainStory(story, { apiKey, model, outletName, fetchImpl, log = console.log }) {
  const base = buildPrompt(story, outletName);
  const sources = story.reports.flatMap((r) => [r.title, r.lead ?? ""]);
  let extra = "";
  let prompt = base;
  const tries = 3;
  for (let attempt = 1; attempt <= tries; attempt++) {
    let raw;
    try {
      raw = await generate({ apiKey, model, prompt, extraInstruction: extra, fetchImpl });
      return validate(raw, sources, { minWords: attempt === tries ? LAST_MIN_WORDS : MIN_WORDS });
    } catch (e) {
      if (e instanceof FatalGeminiError) throw e;
      log(`  gemini: ${story.id} attempt ${attempt} rejected: ${e.message}`);
      if (/HTTP 400/.test(e.message)) return null; // a malformed request will not improve on retry
      if (e instanceof LengthError && raw) {
        // Revise the previous answer instead of starting over.
        prompt = `${base}\n\nAz előző válaszod (JSON), amelyet át kell dolgoznod:\n${JSON.stringify(raw)}`;
        extra = /short/.test(e.message)
          ? `\n\nYour previous answer (in the user message) was ${e.message.slice(0, 120)}. Rewrite it: keep every fact,\n` +
            "attribution, the headline and the terms, but expand each body paragraph to 110-150 words (5-7 sentences) with\n" +
            "general background, how the institution or procedure works, each side's attributed position and what is still\n" +
            "unknown. Add paragraphs from the section plan that are missing. Keep notes and subheads aligned with body. No new facts about the event."
          : `\n\nYour previous answer (in the user message) was ${e.message.slice(0, 120)}. Tighten it to 800-1100 words without losing facts.`;
      } else {
        prompt = base;
        extra = `\n\nYour previous answer was rejected (${e.message.slice(0, 160)}). Fix that.`;
      }
    }
  }
  return null;
}
