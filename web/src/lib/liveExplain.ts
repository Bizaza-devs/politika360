// On-demand explanations from the Cloudflare Worker (see /worker). Used only when nothing
// pre-written matches a selection. The URL is public build-time config (NEXT_PUBLIC_EXPLAIN_API,
// from the EXPLAIN_API_URL repository variable); it is not a secret. Empty = feature off.
export const EXPLAIN_API = process.env.NEXT_PUBLIC_EXPLAIN_API ?? "";

export type LiveExplanation = { term: string; inGeneral: string; inContext?: string; example?: string };

export type LiveResult = { ok: true; data: LiveExplanation } | { ok: false; message: string };

/** Asks the Worker; never throws. Times out after 15 seconds. */
export type LiveInput = { text: string; storyId?: string; title?: string; paragraph?: string; outlets?: string; date?: string };

export async function requestLive(input: LiveInput): Promise<LiveResult> {
  if (!EXPLAIN_API) return { ok: false, message: "" };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(EXPLAIN_API, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
      signal: ctrl.signal,
    });
    const body = await res.json().catch(() => null);
    if (res.ok && body?.term && body?.inGeneral) return { ok: true, data: body as LiveExplanation };
    // The Worker's own Hungarian message for rate limits and the daily cap; silent otherwise.
    const show = res.status === 429 || body?.error === "daily_cap";
    return { ok: false, message: show && typeof body?.message === "string" ? body.message : "" };
  } catch {
    return { ok: false, message: "" };
  } finally {
    clearTimeout(timer);
  }
}
