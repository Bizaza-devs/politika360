// Politika360 explain Worker: POST /explain { text, storyId?, title?, paragraph? } -> Hungarian explanation.
// The Gemini key is only ever read from the GEMINI_API_KEY Worker secret.
import { buildPrompt, cacheKey, corsHeaders, dayKey, MemoryCache, RESPONSE_SCHEMA, SYSTEM_PROMPT, validateInput, validateOutput, WindowLimiter } from "./logic.mjs";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const memory = new MemoryCache();
const ipFallback = new WindowLimiter(6, 60e3); // used only when the PER_IP binding is missing
let localDaily = { day: "", count: 0 }; // used only when the USAGE KV namespace is missing

const json = (status, body, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...headers } });

async function underIpLimit(env, ip) {
  if (env.PER_IP?.limit) return (await env.PER_IP.limit({ key: ip })).success;
  return ipFallback.hit(ip);
}

/** Counts one Gemini call against the daily cap. Returns false when the cap is reached. */
async function takeDailySlot(env, now = new Date()) {
  const cap = Number(env.DAILY_CAP ?? 400);
  const key = dayKey(now);
  if (env.USAGE) {
    // KV is eventually consistent, so the cap is approximate; good enough to protect the quota.
    const used = Number((await env.USAGE.get(key)) ?? 0);
    if (used >= cap) return false;
    await env.USAGE.put(key, String(used + 1), { expirationTtl: 2 * 86400 });
    return true;
  }
  if (localDaily.day !== key) localDaily = { day: key, count: 0 };
  return ++localDaily.count <= cap;
}

async function askGemini(env, input, fetchImpl) {
  const res = await fetchImpl(`${API_BASE}/models/${encodeURIComponent(env.GEMINI_MODEL || "gemini-3.5-flash-lite")}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: buildPrompt(input) }] }],
      generationConfig: { temperature: 0.2, responseMimeType: "application/json", responseJsonSchema: RESPONSE_SCHEMA },
    }),
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`); // the key is never part of an error
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  return validateOutput(JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")));
}

export async function handle(request, env, ctx, { fetchImpl = fetch, cache = globalThis.caches?.default } = {}) {
  const url = new URL(request.url);
  const cors = corsHeaders(request.headers.get("origin"), env.ALLOWED_ORIGIN);
  if (url.pathname !== "/explain") return json(404, { error: "not_found", message: "Ismeretlen útvonal." });
  if (!cors) return json(403, { error: "origin_not_allowed", message: "Ezt a szolgáltatást csak a Politika360 oldala hívhatja." });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return json(405, { error: "method_not_allowed", message: "Csak POST kérés." }, cors);
  if (!env.GEMINI_API_KEY) return json(503, { error: "not_configured", message: "A magyarázó szolgáltatás még nincs beállítva." }, cors);

  const raw = await request.text();
  if (raw.length > 4000) return json(413, { error: "too_large", message: "Túl nagy kérés." }, cors);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: "invalid_json", message: "A kérés nem érvényes JSON." }, cors);
  }
  const v = validateInput(body);
  if (!v.ok) return json(400, { error: "invalid_input", message: v.error }, cors);

  const key = await cacheKey(v.value);
  const cacheUrl = `https://explain-cache.politika360/${key}`;
  const fromMemory = memory.get(key);
  if (fromMemory) return json(200, { ...fromMemory, cached: true }, cors);
  try {
    const hit = cache && (await cache.match(cacheUrl));
    if (hit) {
      const value = await hit.json();
      memory.set(key, value);
      return json(200, { ...value, cached: true }, cors);
    }
  } catch {
    // The Cache API is unavailable in some environments (e.g. workers.dev); the memory cache still works.
  }

  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (!(await underIpLimit(env, ip))) {
    return json(429, { error: "rate_limited", message: "Túl sok kérés egyszerre. Próbáld újra egy perc múlva." }, { ...cors, "retry-after": "60" });
  }
  if (!(await takeDailySlot(env))) {
    return json(503, { error: "daily_cap", message: "Mára elfogyott az élő magyarázatok kerete. Holnap újra elérhető." }, cors);
  }

  let value;
  try {
    value = await askGemini(env, v.value, fetchImpl);
  } catch (e) {
    console.log(`explain failed: ${e.message}`);
    return json(502, { error: "upstream_error", message: "Most nem sikerült magyarázatot kérni. Próbáld újra később." }, cors);
  }
  memory.set(key, value);
  if (cache) {
    const stored = cache.put(cacheUrl, new Response(JSON.stringify(value), { headers: { "cache-control": "public, max-age=21600" } }));
    ctx?.waitUntil?.(stored.catch(() => {}));
  }
  return json(200, { ...value, cached: false }, cors);
}

export default { fetch: (request, env, ctx) => handle(request, env, ctx) };
