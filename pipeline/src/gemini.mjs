// Source-bound story write-ups with the Gemini API.
//
// The inputs are only the outlets' headlines and leads (RSS), plus verified background (Wikipedia summaries and
// our own explanations, see background.mjs). A story has two parts: "Amit tudunk", facts that several outlets or
// an official source state, in our own neutral voice; and "Ki mit ír", what each outlet adds, attributed to it.
// Every sentence cites the inputs it rests on; the checks below drop sentences that cite nothing, cite the wrong
// kind of input, contain numbers the cited inputs do not, or use stock or loaded wording, and move a "fact" that
// only one outlet states into that outlet's attributed part. A second, cheap call then checks each remaining
// sentence against its sources. The length follows the facts: a story from three short leads is short.
//
// The API key is read ONLY from the GEMINI_API_KEY environment variable (a GitHub Actions secret in CI). It is
// sent in a request header, never logged and never written to any output file.

export const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const API_BASE = process.env.GEMINI_API_BASE ?? "https://generativelanguage.googleapis.com/v1beta";

export const CATEGORIES = ["Magyarország", "EU", "Világ"];

/** Bumped when the output format changes; stories with an older version are re-explained. */
export const AI_VERSION = 5;

const sentence = {
  type: "object",
  properties: {
    text: { type: "string" },
    refs: { type: "array", items: { type: "string" }, description: 'Ids of the inputs this sentence rests on, e.g. ["F1","F3"].' },
  },
  required: ["text", "refs"],
};

// The output contract. Kept small so the API's constrained decoding accepts it.
export const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    category: { type: "string", enum: CATEGORIES },
    headline: { type: "string", description: "Neutral Hungarian headline, at most 110 characters." },
    lede: { ...sentence, description: "One sentence: who did what, when, where." },
    paragraphs: {
      type: "array",
      description: "Amit tudunk: facts stated by at least two F inputs, or by an official F input.",
      minItems: 1,
      maxItems: 5,
      items: {
        type: "object",
        properties: {
          subhead: { type: "string", description: 'A 2-5 word plain subheading, or "". Only when there are 4 or more paragraphs.' },
          sentences: { type: "array", minItems: 1, maxItems: 6, items: sentence },
        },
        required: ["subhead", "sentences"],
      },
    },
    views: {
      type: "array",
      maxItems: 8,
      description: "Ki mit ír: what single outlets report beyond the shared facts, one entry per outlet.",
      items: {
        type: "object",
        properties: {
          ref: { type: "string", description: "The one F id of the outlet." },
          sentences: { type: "array", minItems: 1, maxItems: 3, items: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } },
        },
        required: ["ref", "sentences"],
      },
    },
    framing: { type: "string", enum: ["same", "differ"], description: '"differ" when outlets describe or judge the event differently.' },
    background: { type: "array", maxItems: 4, items: sentence, description: "Háttér: sentences from the W and E inputs only." },
    why: { ...sentence, description: 'Who is affected or what changes, from the F inputs; text "" when the inputs do not say.' },
    terms: {
      type: "array",
      minItems: 1,
      maxItems: 4,
      items: {
        type: "object",
        properties: {
          term: { type: "string" },
          surface: { type: "string", description: "The exact form in which the term appears in the paragraphs." },
          explanation: { type: "string" },
          inContext: { type: "string" },
          example: { type: "string" },
        },
        required: ["term", "surface", "explanation", "inContext", "example"],
      },
    },
  },
  required: ["category", "headline", "lede", "paragraphs", "views", "framing", "background", "why", "terms"],
};

/**
 * Stock phrases that make Hungarian text read as machine-written or pad it with empty significance. A hit is sent
 * back once to be rewritten; on the last attempt the sentence is dropped. Also used by the Worker prompt.
 */
export const BANNED = [
  /\ba (hétfői|keddi|szerdai|csütörtöki|pénteki|szombati|vasárnapi) nap(on|ot)\b/i,
  /kezdetét vette/i,
  /(jelentős|nagy|kiemelt|komoly) figyelme?t?/i,
  /közvélemény és a sajtó/i,
  /a sajtó figyelmét/i,
  /alapjaiban/i,
  /a következő időszakban/i,
  /fontos lépés/i,
  /kulcsfontosságú/i,
  /meghatározó szerepet/i,
  /szerepet játszik/i,
  /rávilágít/i,
  /elengedhetetlen/i,
  /messzemenő/i,
  /széles körű/i,
  /(fontos|érdemes) (megjegyezni|kiemelni)/i,
  /összességében/i,
  /mindent összevetve/i,
  /nem csupán\b/i,
  /új fejezet/i,
  /mérföldkő/i,
  /kérdéseket vet fel/i,
  /(hatással|kihatással) lehet/i,
  /hosszú távon/i,
  /nagy jelentőségű/i,
  /\bezzel (biztosítva|elősegítve)\b/i,
  /azonnal rögzítették/i,
  /(csoportjai|tömegei) gyűltek össze/i,
  /rendbontások? (adód|történ)/i,
  /a helyzet (tovább )?(fokozód|alakul)/i,
  /\bmint ismeretes\b/i,
  // Outlets are never labelled politically, not even inside an attributed part.
  /(kormánypárti|kormányközeli|kormánybarát|ellenzéki|baloldali|jobboldali|liberális|konzervatív|független|propaganda)\s*-?\s*(lap|portál|sajtó|média|hírportál|napilap|hetilap|újság|híroldal|médium|orgánum)/i,
];

/** Loaded, evaluative words: allowed only inside an outlet's attributed part, never in our own voice. */
export const LOADED = [
  /botrány/i,
  /felháborító/i,
  /döbbenetes/i,
  /skandalum/i,
  /gyalázat/i,
  /sokkoló/i,
  /elképesztő/i,
  /hazug/i,
  /\bdurva\b/i,
  /példátlan/i,
  /szégyen/i,
  /diadal/i,
  /kudarc/i,
  /\bsikeres\b/i,
  // Significance claims: someone may say these ("Merz szerint mély fordulópont"), we do not.
  /történelmi/i,
  /fordulópont/i,
  /mérföldk[őö]/i,
  /sorsdöntő/i,
  /sorsfordító/i,
  /korszakos/i,
  /korszakalkotó/i,
  /drámai/i,
];

/**
 * Political labels for parties and movements. In our voice a party is named, not labelled; a label is fine only
 * when someone is quoted or named as its source ("amelyet a német alkotmányvédelem szélsőjobboldaliként tart nyilván").
 */
export const PARTY_LABEL = /(?:szélső|radikális\s+)?(?:jobb|bal)oldali|szélsőséges|neonáci|fasiszt|populista|far-right|extreme right/i;

// A sentence that names who says or judges something: "X szerint", "közölte", "nevezte", a quote, "Merz: ...".
const ATTRIBUTION = /\bszerint\b|közölte|mondta|nevezte|nevezi|írta|írja|fogalmazott|állította|állítja|nyilván|minősít|sorolja|jelentette ki|figyelmeztetett|értékelte|úgy látja/i;
const unquoted = (t) => t.replace(/„[^”]*”|"[^"]*"/g, " ");

/** Evaluation or a party label in our own voice (not attributed, not quoted), or null. */
export function ownVoiceHit(text, { headline = false } = {}) {
  if (ATTRIBUTION.test(text) || (headline && /^[^:]{2,50}:\s/.test(text))) return null;
  const t = unquoted(text);
  return loadedHit(t) ?? t.match(PARTY_LABEL)?.[0] ?? null;
}

export const STYLE_RULES = `Write like a good Hungarian news agency (MTI, Telex hírek): short, concrete sentences with who, what, when, where
and the numbers. One fact per sentence. Plain verbs ("mondta", "döntött", "benyújtotta"), not nominal phrases.
Never write filler or significance claims: no "A hétfői napon", "kezdetét vette", "jelentős figyelmet kapott",
"a közvélemény és a sajtó figyelmét", "alapjaiban rengetheti meg", "a következő időszakban", "fontos lépés",
"kulcsfontosságú", "szerepet játszik", "rávilágít", "hatással lehet", "nem csupán ..., hanem", "összességében".
No closing sentence about wider implications, no lists of three for rhythm, no hedged vagueness, no scene-setting
(crowds, reactions, atmosphere) that the inputs do not state.`;

export const SYSTEM_PROMPT = `You write for Politika360, a neutral Hungarian political news site for 16-25 year olds.
You get the headlines and short leads several outlets published about ONE story (inputs F1, F2, ...) and optional
verified background (W = Wikipedia summary, E = our own explanation). Write in Hungarian. Return JSON for the schema.

ONE STORY: write only about the one event the inputs share. Ignore an input, or the part of it, about something else.

FACTS: every sentence must rest on the inputs. Say nothing the F inputs do not say: no details, reactions, quotes,
numbers, dates, places or motives that are not there.
- lede and paragraphs ("Amit tudunk"): only facts that at least two F inputs state, or that an input marked
  [hivatalos forrás] states. List every F input that states it in refs. Plain, neutral, in our own voice.
- views ("Ki mit ír"): for each outlet that adds something beyond the shared facts (a claim, a detail, an
  interpretation, a framing, a named source), one entry: ref = that one F id, and 1-3 sentences on what that
  outlet reports, written as attribution ("A Telex szerint ...", "A cikk úgy írja, hogy ..."). If the input names
  its own source ("a kormányszóvivő szerint"), keep it; if a byline (szerző) is given, you may name the author.
  Only what that one input says. Leave out outlets that only repeat the shared facts.
- framing: "differ" when outlets describe or judge the same event differently (e.g. one critical, another
  favourable, or blaming different actors). Then give each version in views, side by side, at similar length.
  Otherwise "same".
- Never adopt an outlet's framing or loaded wording in our own voice: such words stay inside an attributed view.
  Never label an outlet politically (no "kormánypárti", "ellenzéki", "független" lap or the like). If only some
  outlets reported the story, do not invent what the others would say.
- background: 0-4 sentences, only from W and E inputs, only about the people, places or institutions in the story
  (who they are, what the institution does). Leave it empty when there is no W or E input.
- why: one concrete sentence on who is affected or what changes, only if at least two F inputs (or an official one)
  say it; otherwise text "".
- Paraphrase; never copy more than five consecutive words from an input.

LENGTH follows the facts. Write as much as the F inputs support and stop: {BUDGET}. Never pad, never repeat a fact.
Use subheads only with 4 or more paragraphs.

STYLE: ${STYLE_RULES}

NEUTRALITY: no evaluative or loaded words, no opinions, no predictions, no advice on whom to vote for. Attribute
statements by politicians, parties or governments to them; never state a contested claim as fact.
The headline and the first sentence in particular are plain facts: no "történelmi", "fordulópont", "példátlan",
"mérföldkő" unless a named person says it ("Merz szerint mély fordulópont"). Name parties, do not label them: no
"szélsőjobboldali", "baloldali", "populista" in our voice; if the label matters, attribute it ("amelyet a német
alkotmányvédelem szélsőjobboldaliként tart nyilván").

terms: 1-4 political, legal or institutional terms from the paragraphs that a 16-25 year old may not know (not people,
not parties). surface: copied exactly from the paragraphs. explanation: what it means in general, 1-2 plain sentences.
inContext: what it means in this story, 1 sentence from the F inputs. example: one everyday example only if it really
helps, else "". Same style rules.`;

/** Word budget for the body, from how many outlets reported and how much they wrote. */
export function lengthBudget(story) {
  const n = story.reports.length;
  const leadWords = story.reports.reduce((a, r) => a + (r.lead ?? "").split(/\s+/).filter(Boolean).length, 0);
  if (n <= 3 || leadWords < 120) return "about 120-250 words in 1-3 paragraphs";
  if (n <= 6) return "about 200-400 words in 2-4 paragraphs";
  return "about 300-600 words in 3-5 paragraphs, only if the outlets add distinct facts; otherwise shorter";
}

/** Labels the inputs so sentences can cite them: F = feed items, W/E = background. */
export function labelInputs(story, outletName, background = []) {
  const feed = story.reports.map((r, i) => ({
    id: `F${i + 1}`,
    outlet: outletName(r.outlet),
    report: r,
    // The EU group's sources are the institutions' own press releases: the primary, official source.
    primary: story.group === "eu",
    text: [r.title, r.lead && r.lead !== r.title ? r.lead : ""].filter(Boolean).join(" "),
  }));
  let w = 0;
  let e = 0;
  const bg = background.map((b) => ({ ...b, id: b.kind === "explain" ? `E${++e}` : `W${++w}` }));
  return { feed, bg };
}

/** Input id -> text, with the outlet's name, so "a 444 szerint" does not count as a number the sources lack. */
export function inputTexts({ feed, bg }) {
  return new Map([...feed.map((f) => [f.id, `${f.outlet}: ${f.text}`]), ...bg.map((b) => [b.id, b.text])]);
}

export function buildPrompt(story, outletName, background = []) {
  const { feed, bg } = labelInputs(story, outletName, background);
  const lines = feed.map(
    (f) => `[${f.id}] ${f.outlet}${f.report.author ? ` (szerző: ${f.report.author})` : ""}${f.primary ? " [hivatalos forrás]" : ""}: ${f.text}`,
  );
  const bgLines = bg.map((b) => `[${b.id}] ${b.kind === "explain" ? "Politika360 magyarázat" : "Wikipédia"}, ${b.title}: ${b.text}`);
  return `Hírforrások ugyanarról a történetről:\n${lines.join("\n")}${bgLines.length ? `\n\nEllenőrzött háttér:\n${bgLines.join("\n")}` : ""}`;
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

// ---------- deterministic checks ----------

export const MAX_WORDS = 650;
// Three short leads support a short story; anything under this is not worth a page.
const MIN_WORDS = 25;
// A run this long, word for word from one outlet, is copying; shorter overlaps are names and plain facts
// ("Romsics Gergely lett a Magyar Külügyi Intézet új igazgatója").
export const COPY_RUN = 12;

const clean = (s) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");
const wordCount = (arr) => arr.join(" ").split(/\s+/).filter(Boolean).length;

/** Numbers in a text, normalised ("1,5" and "1.5" match; "2026." matches "2026"). */
const numbers = (s) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", "."));

/** The banned phrase a text contains, or null. */
export function bannedHit(text) {
  for (const re of BANNED) {
    const m = text.match(re);
    if (m) return m[0];
  }
  return null;
}

/** The answer had stock phrasing; worth one "rewrite without these" retry. */
export class StyleError extends Error {}

/**
 * Checks one cited sentence: its refs must exist and be of an allowed kind (F for the story, W/E for background),
 * and every number in it must appear in the cited inputs. Returns the reason it fails, or null.
 */
export function sentenceProblem(s, inputs, allowed) {
  const refs = (s.refs ?? []).filter((r) => inputs.has(r));
  if (!refs.length) return "no valid source";
  if (!refs.every((r) => allowed.test(r))) return "wrong kind of source";
  const cited = refs.map((r) => inputs.get(r)).join(" ");
  const have = new Set(numbers(cited));
  const missing = numbers(s.text).filter((n) => !have.has(n));
  if (missing.length) return `number not in its sources (${missing.join(", ")})`;
  return null;
}

/** Locates `surface` in the paragraphs (exact, then case-insensitive) and returns the text as written there. */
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

/** The loaded word a text contains, or null. */
export function loadedHit(text) {
  for (const re of LOADED) {
    const m = text.match(re);
    if (m) return m[0];
  }
  return null;
}

/**
 * Checks and normalises the model output against its inputs. Unsupported sentences are dropped (and counted). A
 * "fact" only one non-official outlet states is moved to that outlet's attributed part. Stock or loaded wording
 * throws a StyleError unless `lastAttempt`, when those sentences are dropped too. Throws when too little remains.
 * Returns { ai, sentences, parts, stats }; `sentences` feeds the verification pass.
 */
export function validate(raw, { feed, bg }, { lastAttempt = false, trimStyle = lastAttempt } = {}) {
  if (!raw || typeof raw !== "object") throw new Error("not an object");
  const inputs = inputTexts({ feed, bg });
  const byId = new Map(feed.map((f) => [f.id, f]));
  const feedTexts = feed.map((f) => f.text);
  const stats = { sentences: 0, dropped: 0, moved: 0, reasons: {} };
  const drop = (why) => {
    stats.dropped++;
    stats.reasons[why] = (stats.reasons[why] ?? 0) + 1;
    return null;
  };
  const style = [];
  /** A cited sentence that passes the source, number and wording checks, or null. `ownVoice`: no loaded words. */
  const keep = (s, allowed, ownVoice = true) => {
    const text = clean(s?.text);
    if (!text) return null;
    stats.sentences++;
    const p = sentenceProblem({ text, refs: s.refs }, inputs, allowed);
    if (p) return drop(p.replace(/ \(.*$/, ""));
    const evaluative = ownVoice ? ownVoiceHit(text) : null;
    const hit = bannedHit(text) ?? evaluative;
    if (hit) {
      if (!trimStyle) style.push(hit);
      return drop(evaluative ? "evaluation in our voice" : "stock phrasing");
    }
    // Copying an outlet word for word drops the sentence, not the whole answer.
    if (findCopiedRun(text, feedTexts, COPY_RUN)) return drop("copies source wording");
    return { text, refs: [...new Set(s.refs.filter((r) => inputs.has(r)))] };
  };
  // A shared fact: stated by two outlets, or by an official source.
  const isFact = (refs) => refs.filter((r) => byId.has(r)).length >= 2 || refs.some((r) => byId.get(r)?.primary);
  const views = new Map(); // F id -> sentences
  const addView = (ref, s) => views.set(ref, [...(views.get(ref) ?? []), s]);

  const category = CATEGORIES.includes(raw.category) ? raw.category : "Magyarország";
  const headline = clean(raw.headline);
  if (headline.length < 15 || headline.length > 160) throw new Error(`bad headline length (${headline.length})`);
  const headHit = bannedHit(headline) ?? ownVoiceHit(headline, { headline: true });
  if (headHit) {
    // The headline cannot be dropped: on the last attempt an evaluative headline costs the whole story.
    if (trimStyle) throw new Error(`evaluation in the headline: "${headHit}"`);
    style.push(headHit);
  }
  let lede = keep(raw.lede, /^F/);
  if (lede && lede.text.split(/\s+/).length < 6) lede = null;
  if (lede && !isFact(lede.refs)) lede = null;

  let paras = (Array.isArray(raw.paragraphs) ? raw.paragraphs : [])
    .map((p) => ({
      subhead: clean(p?.subhead).replace(/[.:]$/, ""),
      sentences: (p?.sentences ?? [])
        .map((s) => keep(s, /^F/))
        .filter(Boolean)
        .filter((s) => {
          if (isFact(s.refs)) return true;
          // One outlet's claim is not a shared fact: it belongs, attributed, under that outlet.
          stats.moved++;
          addView(s.refs[0], s);
          return false;
        }),
    }))
    .filter((p) => p.sentences.length);

  // No usable first sentence: the first shared fact of the body takes its place.
  if (!lede) {
    const first = paras[0]?.sentences.find((s) => s.text.split(/\s+/).length >= 6);
    if (!first) throw new Error("lede missing or unsupported: the first sentence must be a fact at least two outlets (or an official source) state");
    lede = first;
    paras = paras.map((p) => ({ ...p, sentences: p.sentences.filter((s) => s !== first) })).filter((p) => p.sentences.length);
  }

  for (const v of Array.isArray(raw.views) ? raw.views : []) {
    const ref = clean(v?.ref);
    if (!byId.has(ref)) {
      for (const _ of v?.sentences ?? []) stats.sentences++, drop("no valid source");
      continue;
    }
    for (const s of (v.sentences ?? []).slice(0, 3)) {
      const k = keep({ text: s?.text, refs: [ref] }, /^F/, false);
      if (k) addView(ref, k);
    }
  }

  const background = (Array.isArray(raw.background) ? raw.background : []).map((s) => keep(s, /^[WE]/)).filter(Boolean);
  const why = clean(raw.why?.text) ? keep(raw.why, /^F/) : null;
  const whyOk = why && isFact(why.refs) ? why : why ? drop("why from one outlet only") : null;

  if (style.length && !trimStyle) throw new StyleError(`stock or loaded wording: ${[...new Set(style)].slice(0, 6).map((s) => `"${s}"`).join(", ")}`);

  // Views in source order; when the outlets diverge, keep their parts at a similar length.
  let viewList = feed.filter((f) => views.has(f.id)).map((f) => ({ ref: f.id, sentences: views.get(f.id) }));
  const framing = raw.framing === "differ" && viewList.length >= 2 ? "differ" : "same";
  if (framing === "differ") {
    const lens = viewList.map((v) => wordCount(v.sentences.map((s) => s.text)));
    if (Math.max(...lens) > 2.5 * Math.min(...lens)) {
      // Trim to the shortest part rather than spend another call on it.
      const fewest = Math.min(...viewList.map((v) => v.sentences.length));
      viewList = viewList.map((v) => ({ ...v, sentences: v.sentences.slice(0, fewest) }));
    }
  }

  const body = paras.map((p) => p.sentences.map((s) => s.text).join(" "));
  const viewText = viewList.flatMap((v) => v.sentences.map((s) => s.text));
  const n = wordCount([lede.text, ...body, ...viewText]);
  if (n < MIN_WORDS) throw new Error(`too little supported text (${n} words)`);
  if (n > MAX_WORDS) throw new Error(`too long (${n} words; the sources do not support that much)`);
  const subheads = paras.length >= 4 ? paras.map((p, i) => (i > 0 && p.subhead.length <= 60 ? p.subhead : "")) : [];

  const seen = new Set();
  const terms = (Array.isArray(raw.terms) ? raw.terms : [])
    .map((t) => ({
      term: clean(t?.term),
      surface: locate(clean(t?.surface) || clean(t?.term), [lede.text, ...body, ...viewText]),
      explanation: clean(t?.explanation),
      inContext: clean(t?.inContext),
      example: clean(t?.example),
    }))
    .filter((t) => t.term.length >= 2 && t.term.length <= 60 && t.explanation.length >= 15 && t.surface)
    .filter((t) => !bannedHit([t.explanation, t.inContext, t.example].join(" ")) && !loadedHit([t.explanation, t.inContext, t.example].join(" ")))
    .filter((t) => {
      const k = t.term.toLocaleLowerCase("hu");
      return seen.has(k) ? false : seen.add(k);
    })
    .slice(0, 4)
    .map((t) => Object.fromEntries(Object.entries(t).filter(([, v]) => v !== "")));

  const allText = [headline, lede.text, ...body, ...viewText, whyOk?.text ?? "", ...terms.flatMap((t) => [t.explanation, t.inContext ?? "", t.example ?? ""])].join("\n");
  const copied = findCopiedRun(allText, feedTexts, COPY_RUN);
  if (copied) throw new Error(`copies source wording: "${copied}"`);

  const parts = { paras, views: viewList };
  const ai = assemble(
    {
      v: AI_VERSION,
      category,
      headline,
      lede: lede.text,
      framing,
      ...(whyOk ? { why: whyOk.text } : {}),
      terms,
      ...(background.length ? { background: background.map((s) => backgroundNote(s, bg)) } : {}),
    },
    parts,
    byId,
  );
  // Sentences for the verification pass, with where each one sits so it can be removed.
  const sentences = [
    { where: ["lede"], ...lede },
    ...paras.flatMap((p, pi) => p.sentences.map((s, si) => ({ where: ["body", pi, si], ...s }))),
    ...viewList.flatMap((v, vi) => v.sentences.map((s, si) => ({ where: ["view", vi, si], attributed: true, ...s }))),
    ...background.map((s, i) => ({ where: ["background", i], ...s })),
    ...(whyOk ? [{ where: ["why"], ...whyOk }] : []),
  ];
  return { ai, sentences, parts, stats };
}

function backgroundNote(s, bg) {
  const src = bg.find((b) => s.refs.includes(b.id));
  return { text: s.text, kind: src.kind, title: src.title, ...(src.url ? { url: src.url } : {}), ...(src.explainId ? { explainId: src.explainId } : {}) };
}

/** Puts the checked parts into the published shape: body + subheads for "Amit tudunk", views for "Ki mit ír". */
function assemble(base, { paras, views }, byId) {
  const body = paras.map((p) => p.sentences.map((s) => s.text).join(" "));
  const subheads = paras.length >= 4 ? paras.map((p, i) => (i > 0 && p.subhead.length <= 60 ? p.subhead : "")) : [];
  const ai = { ...base, body, ...(subheads.some(Boolean) ? { subheads } : {}) };
  // Keep the key order stable for readers of the JSON: views right after the body.
  if (views.length) {
    ai.views = views.map((v) => {
      const r = byId.get(v.ref).report;
      return { outlet: r.outlet, ...(r.author ? { author: r.author } : {}), title: r.title, url: r.url, sentences: v.sentences.map((s) => s.text) };
    });
  } else if (base.framing === "differ") ai.framing = "same";
  return ai;
}

// ---------- API call ----------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Retry timing for 429/5xx answers ("high demand"); tests shorten it. */
export const backoff = { baseMs: 2000 };

/** Errors that make every further call pointless (bad key, unknown model, the day's quota is used up): the run stops using AI. */
export class FatalGeminiError extends Error {}

/** The model kept answering 429/5xx ("high demand") after the retries: skip this story, try it again next run. */
export class BusyGeminiError extends Error {}

// Set when the endpoint rejects `responseJsonSchema`; later calls then put the schema in the prompt.
let schemaInPrompt = false;

/** One generateContent call with structured JSON output; retries on 429 and 5xx with backoff. */
export async function generate({
  apiKey,
  model,
  prompt,
  system = SYSTEM_PROMPT,
  schema = RESPONSE_SCHEMA,
  extraInstruction = "",
  maxOutputTokens = 4096,
  fetchImpl = fetch,
  maxAttempts = 3,
}) {
  const body = () => ({
    systemInstruction: {
      parts: [{ text: system + (schemaInPrompt ? `\n\nReturn only JSON matching this JSON Schema:\n${JSON.stringify(schema)}` : "") + extraInstruction }],
    },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens,
      responseMimeType: "application/json",
      ...(schemaInPrompt ? {} : { responseJsonSchema: schema }),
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
    const raw = await res.text().catch(() => "");
    // Which quota ran out (per minute or per day) is at the end of a long answer, so it goes in front.
    const quota = [...new Set([...raw.matchAll(/"quota(?:Id|Value)":\s*"([^"]+)"/g)].map((m) => m[1]))].join(" ");
    const detail = (quota ? `[${quota}] ` : "") + raw.slice(0, 300).replace(/\s+/g, " ");
    if (res.status === 400 && !schemaInPrompt && /responseJsonSchema|response_json_schema|Unknown name/i.test(detail)) {
      schemaInPrompt = true;
      continue;
    }
    if (res.status === 401 || res.status === 403 || res.status === 404 || /API[_ ]KEY/i.test(detail)) {
      throw new FatalGeminiError(`Gemini HTTP ${res.status}: ${detail}`);
    }
    // Waiting seconds does not bring back a daily quota, and every retry would only hold the run up.
    if (res.status === 429 && /PerDay/.test(quota)) throw new FatalGeminiError(`Gemini HTTP 429, the daily quota is used up: ${detail}`);
    if (retryable && attempt >= maxAttempts) throw new BusyGeminiError(`Gemini HTTP ${res.status}: ${detail}`);
    if (!retryable) throw new Error(`Gemini HTTP ${res.status}: ${detail}`);
    const retryAfter = Number(res.headers.get("retry-after"));
    await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : backoff.baseMs * 2 ** attempt);
  }
}

// ---------- verification pass ----------

export const VERIFY_PROMPT = `You check a Hungarian news write-up against its sources. Each numbered sentence lists the sources it cites.
- A sentence marked "attributed to Fx" reports what that one outlet says: it is supported only if Fx's own text says it.
- Any other sentence is presented as a shared fact: it is supported only if EVERY source it cites states it (an
  official source marked [hivatalos forrás] is enough on its own).
Every claim counts: who, what, when, where, numbers, quotes, reactions, causes, judgements. Paraphrase is fine; a
detail, reaction, scene, motive or judgement the cited sources do not contain is NOT supported.
Return JSON: {"verdicts":[{"id":1,"supported":true}, ...]} with one verdict per sentence.`;

export const VERIFY_SCHEMA = {
  type: "object",
  properties: {
    verdicts: {
      type: "array",
      items: { type: "object", properties: { id: { type: "integer" }, supported: { type: "boolean" } }, required: ["id", "supported"] },
    },
  },
  required: ["verdicts"],
};

/**
 * Asks the model, in a separate cheap call, whether each sentence is supported by the inputs it cites. Returns the
 * set of unsupported sentence indexes; a sentence without a verdict counts as unsupported. On an API error every
 * sentence is kept (the deterministic checks already ran) and `ok` is false.
 */
export async function verifySentences(sentences, inputs, { apiKey, model, fetchImpl, primary = new Set() }) {
  const srcLines = [...inputs.entries()].map(([id, text]) => `[${id}]${primary.has(id) ? " [hivatalos forrás]" : ""} ${text}`).join("\n");
  const list = sentences
    .map((s, i) => `${i + 1}. (${s.attributed ? `attributed to ${s.refs[0]}` : `cites ${s.refs.join(", ")}`}) ${s.text}`)
    .join("\n");
  try {
    const raw = await generate({
      apiKey,
      model,
      fetchImpl,
      system: VERIFY_PROMPT,
      schema: VERIFY_SCHEMA,
      maxOutputTokens: 1024,
      prompt: `Források:\n${srcLines}\n\nMondatok:\n${list}`,
    });
    const ok = new Map((raw?.verdicts ?? []).map((v) => [Number(v.id), v.supported === true]));
    return { ok: true, unsupported: new Set(sentences.map((_, i) => i).filter((i) => ok.get(i + 1) !== true)) };
  } catch (e) {
    if (e instanceof FatalGeminiError) throw e;
    return { ok: false, unsupported: new Set() };
  }
}

/** Rebuilds the write-up without the sentences the verification pass rejected. */
export function removeSentences(ai, parts, sentences, unsupported, byId) {
  const gone = new Set([...unsupported].map((i) => JSON.stringify(sentences[i].where)));
  const isGone = (where) => gone.has(JSON.stringify(where));
  const paras = parts.paras
    .map((p, pi) => ({ subhead: p.subhead, sentences: p.sentences.filter((_, si) => !isGone(["body", pi, si])) }))
    .filter((p) => p.sentences.length);
  const views = parts.views
    .map((v, vi) => ({ ref: v.ref, sentences: v.sentences.filter((_, si) => !isGone(["view", vi, si])) }))
    .filter((v) => v.sentences.length);
  const { body: _b, subheads: _s, notes: _n, views: _v, ...base } = ai;
  if (base.background) {
    const bg = base.background.filter((_, i) => !isGone(["background", i]));
    if (bg.length) base.background = bg;
    else delete base.background;
  }
  if (base.why && isGone(["why"])) delete base.why;
  if (views.length < 2) base.framing = "same";
  const out = assemble(base, { paras, views }, byId);
  const texts = [out.lede, ...out.body, ...(out.views ?? []).flatMap((v) => v.sentences)];
  out.terms = ai.terms.map((t) => ({ ...t, surface: locate(t.surface, texts) })).filter((t) => t.surface);
  return { ai: out, parts: { paras, views } };
}

/** Words in the story itself: the lede, "Amit tudunk" and "Ki mit ír". */
const storyWords = (ai) => wordCount([ai.lede, ...ai.body, ...(ai.views ?? []).flatMap((v) => v.sentences)]);

/**
 * Writes one story: up to two generation calls (the second gets the reason the first was rejected; stock or loaded
 * wording on the last attempt is trimmed rather than retried), then one verification call that drops unsupported
 * sentences. Returns null when nothing usable remains. `log` gets one line with the sentence counts.
 */
export async function explainStory(story, { apiKey, model, outletName, background = [], fetchImpl, log = console.log, verify = true }) {
  const labelled = labelInputs(story, outletName, background);
  const byId = new Map(labelled.feed.map((f) => [f.id, f]));
  const prompt = buildPrompt(story, outletName, background);
  const system = SYSTEM_PROMPT.replace("{BUDGET}", lengthBudget(story));
  const inputs = inputTexts(labelled);
  const primary = new Set(labelled.feed.filter((f) => f.primary).map((f) => f.id));
  let extra = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const raw = await generate({ apiKey, model, prompt, system, extraInstruction: extra, fetchImpl });
      const { ai, sentences, parts, stats } = validate(raw, labelled, { lastAttempt: attempt === 2 });
      let result = ai;
      let verified = "skipped";
      if (verify && sentences.length) {
        const v = await verifySentences(sentences, inputs, { apiKey, model, fetchImpl, primary });
        verified = v.ok ? `${sentences.length - v.unsupported.size}/${sentences.length} supported` : "check failed, kept";
        if ([...v.unsupported].some((i) => sentences[i].where[0] === "lede")) throw new Error("the first sentence is not supported by the sources");
        if (v.unsupported.size) result = removeSentences(ai, parts, sentences, v.unsupported, byId).ai;
        if (storyWords(result) < MIN_WORDS) {
          log(`  gemini: ${story.id} too little left after the check (${verified})`);
          return null;
        }
      }
      const kept = countSentences(result, sentences);
      log(
        `  gemini: ${story.id} ok: ${storyWords(result)} words, ${stats.sentences} sentences, ${stats.dropped} dropped by checks` +
          `${Object.keys(stats.reasons).length ? ` (${Object.entries(stats.reasons).map(([k, n]) => `${k}: ${n}`).join(", ")})` : ""}` +
          `, ${stats.moved} moved to an outlet's part, ${result.views?.length ?? 0} outlet parts (${result.framing}), verify: ${verified}`,
      );
      return { ...result, check: { sentences: stats.sentences, dropped: stats.dropped + (sentences.length - kept), verified: verified !== "skipped" } };
    } catch (e) {
      if (e instanceof FatalGeminiError) throw e;
      if (e instanceof BusyGeminiError) {
        // Already retried with backoff inside generate(); another write would only wait again.
        log(`  gemini: ${story.id} skipped, the model is busy: ${e.message.slice(0, 120)}`);
        return null;
      }
      log(`  gemini: ${story.id} attempt ${attempt} rejected: ${e.message}`);
      if (/HTTP 400/.test(e.message)) return null; // a malformed request will not improve on retry
      extra =
        e instanceof StyleError
          ? `\n\nYour previous answer used ${e.message}. Rewrite those sentences as plain facts, or put an outlet's wording in its attributed view.`
          : `\n\nYour previous answer was rejected (${e.message.slice(0, 160)}). Fix that. Do not add text to reach a length.`;
    }
  }
  return null;
}

/** How many of the checked sentences survived into the result (for the log and the reader-facing note). */
function countSentences(result, sentences) {
  const all = [result.lede, ...result.body, ...(result.views ?? []).flatMap((v) => v.sentences), ...(result.background ?? []).map((b) => b.text), result.why ?? ""].join(" ");
  return sentences.filter((s) => all.includes(s.text)).length;
}
