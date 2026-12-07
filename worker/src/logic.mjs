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
  const data = new TextEncoder().encode(JSON.stringify([norm(text), storyId, norm(title), norm(paragraph), norm(outlets), date]));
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

export const SYSTEM_PROMPT = `You explain things to 16-25 year old readers of Politika360, a neutral Hungarian political news explainer.
The reader selected a piece of text in an article and wants to understand it. Write in Hungarian. Return JSON that follows the schema.

- term: the selected thing in its base (dictionary) form with correct capitalisation, never the inflected form that was
  selected. A person: their full name as the article gives it (e.g. "Eisenkotot" -> "Gadi Eisenkot"). An adjective made
  from a place: the place ("izraeli" -> "Izrael", "brüsszeli" -> "Brüsszel"). An institution or party: its full official
  name ("az EP-ben" -> "Európai Parlament"). Other words: the dictionary form ("szankciókat" -> "szankció").
- inGeneral: what it means in general, in 1-2 plain sentences.
- inContext: what it means in the given article, in 1 sentence; "" if the article context does not help.
- example: one short everyday example that makes it concrete, or "".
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
    inGeneral: { type: "string" },
    inContext: { type: "string" },
    example: { type: "string" },
  },
  required: ["term", "inGeneral", "inContext", "example"],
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
export function validateOutput(raw) {
  const term = str(raw?.term).slice(0, 80);
  const inGeneral = str(raw?.inGeneral);
  if (!term || inGeneral.length < 15) throw new Error("unusable answer");
  if (inGeneral.length > 600) throw new Error("answer too long");
  const out = { term, inGeneral };
  const inContext = str(raw?.inContext).slice(0, 400);
  const example = str(raw?.example).slice(0, 300);
  if (inContext) out.inContext = inContext;
  if (example) out.example = example;
  return out;
}
