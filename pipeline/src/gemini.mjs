// Neutral story descriptions and key-term explanations generated with the Gemini API.
//
// The API key is read ONLY from the GEMINI_API_KEY environment variable (a GitHub Actions secret
// in CI). It is sent in a request header, never logged and never written to any output file.

export const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const API_BASE = process.env.GEMINI_API_BASE ?? "https://generativelanguage.googleapis.com/v1beta";

export const CATEGORIES = ["Magyarország", "EU", "Világ"];

// The output contract. Kept flat and small so the API's constrained decoding accepts it.
export const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    category: { type: "string", enum: CATEGORIES, description: "Where the story happens." },
    summary: {
      type: "array",
      items: { type: "string" },
      minItems: 2,
      maxItems: 4,
      description: "2-4 short paragraphs in Hungarian, 90-180 words in total.",
    },
    terms: {
      type: "array",
      minItems: 1,
      maxItems: 5,
      items: {
        type: "object",
        properties: {
          term: { type: "string", description: "The term exactly as a reader would meet it, in Hungarian." },
          explanation: { type: "string", description: "1-2 plain-language Hungarian sentences." },
          example: { type: "string", description: "One everyday Hungarian example sentence, or an empty string." },
        },
        required: ["term", "explanation", "example"],
      },
    },
  },
  required: ["category", "summary", "terms"],
};

export const SYSTEM_PROMPT = `You write for Politika360, a Hungarian political news explainer for 16-25 year olds.
You get the headlines and short RSS leads that several Hungarian news outlets published about ONE story.
Write in Hungarian. Return JSON that follows the schema.

summary: a detailed, neutral description of what happened, in 2-4 short paragraphs (90-180 words total).
- Use only facts that appear in the inputs. Do not add background facts, numbers, names or dates that are not in the inputs.
- If outlets report different claims or framings, attribute them ("a(z) X szerint ..., a(z) Y szerint ...") with equal weight and length.
- Attribute claims made by politicians or parties to them; never state a contested claim as fact.
- No evaluative or loaded words (e.g. botrányos, sikeres, hatalmas, kínos), no opinions, no predictions, no advice on whom to vote for.
- Paraphrase. Never copy a sequence of more than five consecutive words from any input.

terms: 2-5 political, legal, economic or institutional terms from this story that a 16-25 year old may not know
(e.g. institutions, procedures, legal or budget concepts). Do not pick people or parties as terms.
- explanation: what the term means in general, in 1-2 plain sentences, without claims about this specific story.
- example: one short everyday example that makes it concrete, or "" if none fits.`;

/** Builds the user message: outlet name, headline and lead for every report. */
export function buildPrompt(story, outletName) {
  const lines = story.reports.map((r, i) => {
    const lead = r.lead && r.lead !== r.title ? `\n   Bevezető: ${r.lead}` : "";
    return `${i + 1}. ${outletName(r.outlet)}: ${r.title}${lead}`;
  });
  return `Hírforrások ugyanarról a történetről:\n${lines.join("\n")}`;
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

const clean = (s) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");

/** Checks and normalises the model output; throws with a reason when it is unusable. */
export function validate(raw, sources) {
  if (!raw || typeof raw !== "object") throw new Error("not an object");
  const category = CATEGORIES.includes(raw.category) ? raw.category : "Magyarország";
  const summary = (Array.isArray(raw.summary) ? raw.summary : []).map(clean).filter((p) => p.length >= 20).slice(0, 4);
  const wordCount = summary.join(" ").split(/\s+/).length;
  if (summary.length === 0 || wordCount < 40) throw new Error(`summary too short (${wordCount} words)`);
  if (wordCount > 320) throw new Error(`summary too long (${wordCount} words)`);
  const seen = new Set();
  const terms = (Array.isArray(raw.terms) ? raw.terms : [])
    .map((t) => ({ term: clean(t?.term), explanation: clean(t?.explanation), example: clean(t?.example) }))
    .filter((t) => t.term.length >= 2 && t.term.length <= 60 && t.explanation.length >= 15)
    .filter((t) => {
      const k = t.term.toLocaleLowerCase("hu");
      return seen.has(k) ? false : seen.add(k);
    })
    .slice(0, 5);
  if (terms.length === 0) throw new Error("no usable terms");
  const allText = [...summary, ...terms.flatMap((t) => [t.explanation, t.example])].join("\n");
  const copied = findCopiedRun(allText, sources);
  if (copied) throw new Error(`copies source wording: "${copied}"`);
  return { category, summary, terms: terms.map((t) => (t.example ? t : { term: t.term, explanation: t.explanation })) };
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
 * Explains one story. Tries twice: if the first answer is invalid (e.g. copies source wording),
 * the second call gets the reason as an extra instruction. Returns null when both fail.
 */
export async function explainStory(story, { apiKey, model, outletName, fetchImpl, log = console.log }) {
  const prompt = buildPrompt(story, outletName);
  const sources = story.reports.flatMap((r) => [r.title, r.lead ?? ""]);
  let extra = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const raw = await generate({ apiKey, model, prompt, extraInstruction: extra, fetchImpl });
      return validate(raw, sources);
    } catch (e) {
      if (e instanceof FatalGeminiError) throw e;
      log(`  gemini: ${story.id} attempt ${attempt} rejected: ${e.message}`);
      if (/HTTP 400/.test(e.message)) return null; // a malformed request will not improve on retry
      extra = `\n\nYour previous answer was rejected (${e.message.slice(0, 160)}). Fix that.`;
    }
  }
  return null;
}
