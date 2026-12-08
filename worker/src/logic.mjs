// Pure helpers for the explain Worker: input validation, CORS, rate limiting, caching, prompt and
// output checks. No Cloudflare APIs here, so everything can be unit-tested in Node.

export const LIMITS = { text: 160, title: 220, paragraph: 1500, storyId: 40, outlets: 160, date: 40 };

const str = (v) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

/** Validates the request body. Returns { ok: true, value } or { ok: false, error }. */
export function validateInput(body) {
  if (!body || typeof body !== "object") return { ok: false, error: "A kérés törzse nem JSON-objektum." };
  const text = str(body.text);
  if (text.length < 2) return { ok: false, error: "Túl rövid kijelölés." };
  if (text.length > LIMITS.text) return { ok: false, error: `A kijelölés legfeljebb ${LIMITS.text} karakter lehet.` };
  const storyId = str(body.storyId);
  if (storyId && (storyId.length > LIMITS.storyId || !/^[\w:.-]+$/.test(storyId))) return { ok: false, error: "Érvénytelen hírazonosító." };
  const title = str(body.title).slice(0, LIMITS.title);
  const paragraph = str(body.paragraph).slice(0, LIMITS.paragraph);
  const outlets = str(body.outlets).slice(0, LIMITS.outlets);
  const date = str(body.date).slice(0, LIMITS.date);
  return { ok: true, value: { text, storyId, title, paragraph, outlets, date } };
}

/** CORS headers for an allowed origin, or null when the origin is not allowed. */
export function corsHeaders(origin, allowed) {
  if (!origin || origin !== allowed) return null;
  return {
    "access-control-allow-origin": allowed,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    vary: "origin",
  };
}

/**
 * Cache key over everything that reaches the prompt. The title and paragraph come from the client,
 * so they must be part of the key: otherwise a request with made-up context could plant an answer
 * that other readers then get for the same selection.
 */
export async function cacheKey({ text, storyId, title = "", paragraph = "", outlets = "", date = "" }) {
  const norm = (s) => s.toLocaleLowerCase("hu");
  const data = new TextEncoder().encode(JSON.stringify([ANSWER_VERSION, norm(text), storyId, norm(title), norm(paragraph), norm(outlets), date]));
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

/** Small in-memory TTL cache (per Worker instance). */
export class MemoryCache {
  constructor(max = 500, ttlMs = 60 * 60e3) {
    Object.assign(this, { max, ttlMs, map: new Map() });
  }
  get(key, now = Date.now()) {
    const hit = this.map.get(key);
    if (!hit) return null;
    if (hit.expires < now) return this.map.delete(key), null;
    return hit.value;
  }
  set(key, value, now = Date.now()) {
    if (this.map.size >= this.max) this.map.delete(this.map.keys().next().value);
    this.map.set(key, { value, expires: now + this.ttlMs });
  }
}

/** Fixed-window counter per key (per Worker instance). Only for local tests; production needs the binding. */
export class WindowLimiter {
  constructor(limit, windowMs) {
    Object.assign(this, { limit, windowMs, map: new Map() });
  }
  hit(key, now = Date.now()) {
    const w = this.map.get(key);
    if (!w || now - w.start >= this.windowMs) {
      this.map.set(key, { start: now, count: 1 });
      return true;
    }
    w.count++;
    return w.count <= this.limit;
  }
}

export const dayKey = (now = new Date()) => `calls:${now.toISOString().slice(0, 10)}`;

/** Bump when the answer's shape changes, so cached answers in the old shape are not served. */
export const ANSWER_VERSION = 3;

export const KINDS = ["person", "place", "organisation", "concept", "other"];

export const SYSTEM_PROMPT = `You explain things to 16-25 year old readers of Politika360, a neutral Hungarian political news explainer.
The reader selected a piece of text in an article and wants to understand it. Write in Hungarian, plainly and briefly, like a
good news agency explainer: short concrete sentences, plain verbs, the facts. Return JSON that follows the schema.

- term: the selected thing in its base (dictionary) form with correct capitalisation, never the inflected form that was
  selected. A person: their full name as the article gives it (e.g. "Eisenkotot" -> "Gadi Eisenkot"). An adjective made
  from a place: the place ("izraeli" -> "Izrael", "brüsszeli" -> "Brüsszel"). An institution or party: its full official
  name ("az EP-ben" -> "Európai Parlament"). Other words: the dictionary form ("szankciókat" -> "szankció").
- kind: person, place (country, city, region), organisation (party, institution, company), concept (legal or political
  term, procedure, idea) or other.
- text: 2-4 sentences of natural prose that fit what was selected. No headings, no lists, no "Általában:" style labels.
  - person: who they are (office, party or institution), then their part in this story.
  - place: one or two basic facts, then why it matters in this story.
  - organisation: what it is and what it does, then its part in this story.
  - concept: what it means in plain words, woven together with what it means in this story.
- inStory: one sentence on the selection's part in this story only, or "" when the article does not say. It is shown
  under an encyclopedia card, so it must not repeat general facts.
- example: one short everyday comparison, only for an abstract concept where it really helps; otherwise "".
- facts: up to 4 short label/value pairs that help at a glance and do not change often (e.g. for a country: "Főváros",
  "EU-tag"; for a procedure: "Ki dönt?", "Meddig tart?"). Leave it empty for people and whenever you are not sure.
- Style: no filler and no significance claims. Never write "kulcsfontosságú", "meghatározó szerepet játszik",
  "fontos lépés", "jelentős figyelmet kapott", "a közvélemény és a sajtó figyelmét", "alapjaiban", "a következő
  időszakban", "kezdetét vette", "rávilágít", "hatással lehet", "nem csupán ..., hanem", "összességében", "érdemes
  megjegyezni". No closing sentence about wider importance, no lists of three for rhythm, no hedging stacks.
- Neutral and factual: no opinions, no evaluative or loaded words, no predictions, no advice on whom to vote for.
- Do not add facts about the specific event that are not in the article text you were given.
- People and parties: say neutrally who they are and the role that matters for this article (e.g. office, party,
  institution). Roles change: prefer what the article itself says, and if you rely on your own knowledge for a
  position that may have changed, phrase it as "a cikk idején" or "korábban", never as a certain current fact.
  Never characterise a person or party (no praise, no criticism, no labels such as radical or populist).
- Only a headline may be given, with its outlets and date: then explain the selection from the headline and general knowledge.
- If the selection is not a meaningful term or phrase (e.g. a fragment), explain the closest meaningful idea briefly.`;

export const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    term: { type: "string" },
    kind: { type: "string", enum: KINDS },
    text: { type: "string", description: "2-4 sentences of natural Hungarian prose" },
    inStory: { type: "string" },
    example: { type: "string" },
    facts: {
      type: "array",
      maxItems: 4,
      items: { type: "object", properties: { label: { type: "string" }, value: { type: "string" } }, required: ["label", "value"] },
    },
  },
  required: ["term", "kind", "text", "inStory", "example", "facts"],
};

export function buildPrompt({ text, title, paragraph, outlets, date }) {
  return [
    `Kijelölt szöveg: „${text}”`,
    title && `A hír címe: ${title}`,
    paragraph && paragraph !== title && `A szöveg, amelyben szerepel: ${paragraph}`,
    outlets && `Források: ${outlets}`,
    date && `A hír dátuma: ${date}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Checks and trims the model's answer; throws when it is unusable. */
/** Stock phrases that read as machine-written; sentences containing them are removed from answers. */
export const BANNED = [
  /\ba (hétfői|keddi|szerdai|csütörtöki|pénteki|szombati|vasárnapi) nap(on|ot)\b/i,
  /kezdetét vette/i,
  /(jelentős|nagy|kiemelt|komoly) figyelme?t?/i,
  /a sajtó figyelmét/i,
  /alapjaiban/i,
  /a következő időszakban/i,
  /fontos lépés/i,
  /kulcsfontosságú/i,
  /meghatározó szerepet/i,
  /szerepet játszik/i,
  /rávilágít/i,
  /elengedhetetlen/i,
  /(fontos|érdemes) (megjegyezni|kiemelni)/i,
  /összességében/i,
  /nem csupán/i,
  /mérföldkő/i,
  /(hatással|kihatással) lehet/i,
];

/** Drops the sentences of `text` that contain a banned phrase. */
export function trimStock(text) {
  const sentences = text.match(/[^.!?]+[.!?]*(\s+|$)/g) ?? [text];
  return sentences
    .filter((s) => !BANNED.some((re) => re.test(s)))
    .join("")
    .trim();
}

export function validateOutput(raw) {
  const term = str(raw?.term).slice(0, 80);
  const text = trimStock(str(raw?.text));
  if (!term || text.length < 20) throw new Error("unusable answer");
  if (text.length > 800) throw new Error("answer too long");
  const kind = KINDS.includes(raw?.kind) ? raw.kind : "other";
  const out = { term, kind, text };
  const inStory = trimStock(str(raw?.inStory)).slice(0, 320);
  const example = trimStock(str(raw?.example)).slice(0, 300);
  if (inStory) out.inStory = inStory;
  if (example) out.example = example;
  const facts = (Array.isArray(raw?.facts) ? raw.facts : [])
    .map((f) => ({ label: str(f?.label).replace(/:$/, "").slice(0, 30), value: str(f?.value).slice(0, 90) }))
    .filter((f) => f.label && f.value)
    .slice(0, 4);
  if (facts.length && kind !== "person") out.facts = facts;
  return out;
}
