import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPrompt, cacheKey, corsHeaders, MemoryCache, validateInput, validateOutput, WindowLimiter } from "../src/logic.mjs";
import { handle } from "../src/index.mjs";

const ORIGIN = "https://bizaza-devs.github.io";
const answer = {
  term: "Európai Unió",
  kind: "organisation",
  text: "Huszonhét európai ország szövetsége, amely közös szabályokat hoz. Itt az uniós támogatásokról van szó.",
  inStory: "Itt az uniós támogatásokról van szó.",
  example: "",
  facts: [{ label: "Tagállamok", value: "27" }],
};

/** A fake Gemini endpoint that counts calls. */
function gemini(responses = []) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init });
    const r = responses.shift() ?? { body: { candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] } };
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200 });
  };
  return { impl, calls };
}

let n = 0;
const req = (body, { origin = ORIGIN, method = "POST", path = "/explain", ip = "1.2.3.4" } = {}) =>
  new Request(`https://w.example${path}`, {
    method,
    headers: { "content-type": "application/json", ...(origin ? { origin } : {}), "cf-connecting-ip": ip },
    body: method === "POST" ? JSON.stringify(body ?? { text: `EU ${++n}`, storyId: "s-1" }) : undefined,
  });

const memoryKv = () => {
  const store = new Map();
  return { get: async (k) => store.get(k) ?? null, put: async (k, v) => void store.set(k, v) };
};
const allow = { limit: async () => ({ success: true }) };
const env = (extra = {}) => ({ ALLOWED_ORIGIN: ORIGIN, GEMINI_API_KEY: "test-key", DAILY_CAP: "100", PER_IP: allow, USAGE: memoryKv(), ...extra });

test("validateInput accepts a normal selection and trims context", () => {
  const v = validateInput({ text: "  EU ", storyId: "s-abc", title: "Cím", paragraph: "x".repeat(5000) });
  assert.ok(v.ok);
  assert.equal(v.value.text, "EU");
  assert.equal(v.value.paragraph.length, 1500);
});

test("validateInput rejects empty, too long and malformed input", () => {
  assert.equal(validateInput(null).ok, false);
  assert.equal(validateInput({ text: "x" }).ok, false);
  assert.equal(validateInput({ text: "y".repeat(161) }).ok, false);
  assert.equal(validateInput({ text: "EU", storyId: "<script>" }).ok, false);
});

test("corsHeaders allows only the configured origin", () => {
  assert.equal(corsHeaders(ORIGIN, ORIGIN)["access-control-allow-origin"], ORIGIN);
  assert.equal(corsHeaders("https://evil.example", ORIGIN), null);
  assert.equal(corsHeaders(null, ORIGIN), null);
});

test("WindowLimiter allows the limit per window, then blocks until the window resets", () => {
  const l = new WindowLimiter(2, 1000);
  assert.ok(l.hit("ip", 0));
  assert.ok(l.hit("ip", 10));
  assert.ok(!l.hit("ip", 20));
  assert.ok(l.hit("other", 20));
  assert.ok(l.hit("ip", 1000));
});

test("MemoryCache expires entries and evicts the oldest", () => {
  const c = new MemoryCache(2, 100);
  c.set("a", 1, 0);
  c.set("b", 2, 0);
  c.set("c", 3, 0);
  assert.equal(c.get("a", 0), null);
  assert.equal(c.get("b", 50), 2);
  assert.equal(c.get("b", 200), null);
});

test("validateOutput keeps the useful fields and rejects empty answers", () => {
  assert.deepEqual(validateOutput(answer), { term: answer.term, kind: "organisation", text: answer.text, inStory: answer.inStory, facts: answer.facts });
  assert.throws(() => validateOutput({ term: "EU", text: "rövid" }));
  // Unknown kinds fall back to "other"; empty facts are dropped; people never get AI facts.
  assert.equal(validateOutput({ ...answer, kind: "weird" }).kind, "other");
  assert.equal(validateOutput({ ...answer, facts: [{ label: "", value: "x" }] }).facts, undefined);
  assert.equal(validateOutput({ ...answer, kind: "person" }).facts, undefined);
});

test("the prompt asks for natural prose, not fixed sections", async () => {
  const { SYSTEM_PROMPT, RESPONSE_SCHEMA } = await import("../src/logic.mjs");
  assert.match(SYSTEM_PROMPT, /No headings/);
  assert.deepEqual(RESPONSE_SCHEMA.required, ["term", "kind", "text", "inStory", "example", "facts"]);
});

test("handle: 403 for other origins, 204 preflight, 405 for GET, 404 for other paths", async () => {
  assert.equal((await handle(req(undefined, { origin: "https://evil.example" }), env(), null, { cache: null })).status, 403);
  assert.equal((await handle(req(undefined, { origin: null }), env(), null, { cache: null })).status, 403);
  const pre = await handle(new Request("https://w.example/explain", { method: "OPTIONS", headers: { origin: ORIGIN } }), env(), null, { cache: null });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-origin"), ORIGIN);
  assert.equal((await handle(req(undefined, { method: "GET" }), env(), null, { cache: null })).status, 405);
  assert.equal((await handle(req(undefined, { path: "/" }), env(), null, { cache: null })).status, 404);
});

test("handle: fails closed (503 not_configured) without the secret, the rate limiter or the KV counter", async () => {
  const g = gemini();
  for (const missing of [{ GEMINI_API_KEY: "" }, { PER_IP: undefined }, { USAGE: undefined }]) {
    const r = await handle(req(), env(missing), null, { fetchImpl: g.impl, cache: null });
    assert.equal(r.status, 503);
    assert.equal((await r.json()).error, "not_configured");
  }
  assert.equal(g.calls.length, 0);
});

test("cacheKey covers the client-sent context, so made-up context cannot poison other readers' answers", async () => {
  const base = { text: "EU", storyId: "s-1", title: "Cím", paragraph: "Valódi bekezdés." };
  assert.equal(await cacheKey(base), await cacheKey({ ...base, text: "eu" }));
  assert.notEqual(await cacheKey(base), await cacheKey({ ...base, paragraph: "Kitalált bekezdés." }));
  assert.notEqual(await cacheKey(base), await cacheKey({ ...base, title: "Más cím" }));
});

test("handle: 400 on bad input", async () => {
  const bad = await handle(req({ text: "" }), env(), null, { cache: null });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error, "invalid_input");
});

test("handle: explains, sends the key only in a header, then answers repeats from cache", async () => {
  const g = gemini();
  const body = { text: "uniós forrás", storyId: "s-cache", title: "Cím", paragraph: "Bekezdés" };
  const first = await handle(req(body), env(), null, { fetchImpl: g.impl, cache: null });
  assert.equal(first.status, 200);
  const data = await first.json();
  assert.equal(data.term, answer.term);
  assert.equal(data.cached, false);
  assert.equal(g.calls[0].init.headers["x-goog-api-key"], "test-key");
  assert.ok(!g.calls[0].url.includes("test-key"));
  const again = await (await handle(req(body), env(), null, { fetchImpl: g.impl, cache: null })).json();
  assert.equal(again.cached, true);
  assert.equal(g.calls.length, 1);
});

test("handle: per-IP rate limit answers 429 with retry-after", async () => {
  const limiter = { limit: async () => ({ success: false }) };
  const r = await handle(req(), env({ PER_IP: limiter }), null, { fetchImpl: gemini().impl, cache: null });
  assert.equal(r.status, 429);
  assert.equal(r.headers.get("retry-after"), "60");
  assert.equal(r.headers.get("access-control-allow-origin"), ORIGIN);
});

test("handle: the daily cap (KV) stops Gemini calls", async () => {
  const g = gemini();
  const e = env({ DAILY_CAP: "2" });
  assert.equal((await handle(req(), e, null, { fetchImpl: g.impl, cache: null })).status, 200);
  assert.equal((await handle(req(), e, null, { fetchImpl: g.impl, cache: null })).status, 200);
  const capped = await handle(req(), e, null, { fetchImpl: g.impl, cache: null });
  assert.equal(capped.status, 503);
  assert.equal((await capped.json()).error, "daily_cap");
  assert.equal(g.calls.length, 2);
});

test("handle: an upstream error becomes a clear 502 without leaking details", async () => {
  const g = gemini([{ status: 500, body: { error: "boom test-key" } }]);
  const r = await handle(req(), env({ PER_IP: { limit: async () => ({ success: true }) } }), null, { fetchImpl: g.impl, cache: null });
  assert.equal(r.status, 502);
  const text = await r.text();
  assert.ok(!text.includes("test-key"));
  assert.match(text, /upstream_error/);
});

test("buildPrompt gives a headline-only selection its outlets and date", () => {
  const v = validateInput({ text: "Magyar Péter", storyId: "s-9", title: "Magyar Péter fogadta a BYD vezérigazgatóját", paragraph: "Magyar Péter fogadta a BYD vezérigazgatóját", outlets: "Telex, 444", date: "2026-12-03" });
  const p = buildPrompt(v.value);
  assert.match(p, /Kijelölt szöveg: „Magyar Péter”/);
  assert.match(p, /Források: Telex, 444/);
  assert.match(p, /A hír dátuma: 2026-12-03/);
  assert.ok(!p.includes("A szöveg, amelyben szerepel")); // same as the title, not repeated
});

test("wrangler.toml: CORS only for the GitHub Pages site, and the KV counter is bound", async () => {
  const { readFileSync } = await import("node:fs");
  const toml = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
  assert.match(toml, /^ALLOWED_ORIGIN = "https:\/\/bizaza-devs\.github\.io"$/m);
  assert.match(toml, /\[\[kv_namespaces\]\]\s*\nbinding = "USAGE"\s*\nid = "\w+"/);
  assert.match(toml, /\[\[ratelimits\]\]\s*\nname = "PER_IP"/);
});

test("the prompt asks for the base form of names, places and institutions", async () => {
  const { SYSTEM_PROMPT } = await import("../src/logic.mjs");
  assert.match(SYSTEM_PROMPT, /"Eisenkotot" -> "Gadi Eisenkot"/);
  assert.match(SYSTEM_PROMPT, /"izraeli" -> "Izrael"/);
});

test("validateOutput removes sentences with stock phrasing", () => {
  const out = validateOutput({
    term: "Európai Bizottság",
    kind: "organisation",
    text: "Az Európai Unió végrehajtó testülete. Kulcsfontosságú szerepet játszik az uniós politikában. Ő javasolja az új uniós jogszabályokat.",
    inStory: "Ez fontos lépés az ügyben.",
  });
  assert.equal(out.text, "Az Európai Unió végrehajtó testülete. Ő javasolja az új uniós jogszabályokat.");
  assert.equal(out.inStory, undefined);
  assert.throws(() => validateOutput({ term: "x", text: "Összességében ez meghatározó szerepet játszik." }), /unusable/);
});

// --- Cron trigger: starting the news pipeline -------------------------------------------------
import { dispatchPipeline } from "../src/index.mjs";

function github(status = 204) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init });
    return new Response(null, { status });
  };
  return { impl, calls };
}

test("dispatch: without a token it does nothing", async () => {
  const gh = github();
  const r = await dispatchPipeline({}, gh.impl);
  assert.deepEqual(r, { ok: false, reason: "not_configured" });
  assert.equal(gh.calls.length, 0);
});

test("dispatch: posts a workflow_dispatch for main with the token", async () => {
  const gh = github(204);
  const r = await dispatchPipeline({ GH_DISPATCH_TOKEN: "t0k" }, gh.impl);
  assert.deepEqual(r, { ok: true });
  assert.equal(gh.calls.length, 1);
  const { url, init } = gh.calls[0];
  assert.equal(url, "https://api.github.com/repos/Bizaza-devs/politika360/actions/workflows/news-pipeline.yml/dispatches");
  assert.equal(init.method, "POST");
  assert.equal(init.headers.authorization, "Bearer t0k");
  assert.ok(init.headers["user-agent"]);
  assert.deepEqual(JSON.parse(init.body), { ref: "main" });
});

test("dispatch: reports a GitHub error without leaking the token", async () => {
  const gh = github(401);
  const logs = [];
  const orig = console.log;
  console.log = (m) => logs.push(String(m));
  try {
    const r = await dispatchPipeline({ GH_DISPATCH_TOKEN: "secret-xyz" }, gh.impl);
    assert.deepEqual(r, { ok: false, reason: "http_401" });
  } finally {
    console.log = orig;
  }
  assert.ok(logs.every((l) => !l.includes("secret-xyz")));
});

test("dispatch: trims a pasted token's line break", async () => {
  const gh = github(204);
  await dispatchPipeline({ GH_DISPATCH_TOKEN: "t0k
" }, gh.impl);
  assert.equal(gh.calls[0].init.headers.authorization, "Bearer t0k");
});
