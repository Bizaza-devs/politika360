// On-demand explanations from the Cloudflare Worker (see /worker). Used only when nothing
// pre-written matches a selection. The URL is public build-time config (NEXT_PUBLIC_EXPLAIN_API,
// from the EXPLAIN_API_URL repository variable); it is not a secret. Empty = feature off.
export const EXPLAIN_API = process.env.NEXT_PUBLIC_EXPLAIN_API ?? "";

export type LiveKind = "person" | "place" | "organisation" | "concept" | "other";

/** The Worker's answer: short natural prose that fits the selection, plus optional extras. */
export type LiveExplanation = {
  term: string;
  kind: LiveKind;
  /** 2-4 sentences: what it is, woven together with its part in this story. */
  text: string;
  /** One sentence on its part in this story only (shown under a Wikipedia card). */
  inStory?: string;
  example?: string;
  facts?: { label: string; value: string }[];
};

/** Accepts the current answer shape and the Worker's earlier one (term, inGeneral, inContext, example). */
export function normaliseLive(body: unknown): LiveExplanation | null {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b.term !== "string") return null;
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const kinds: LiveKind[] = ["person", "place", "organisation", "concept", "other"];
  const kind = kinds.includes(b.kind as LiveKind) ? (b.kind as LiveKind) : "other";
  const text = s(b.text) || [s(b.inGeneral), s(b.inContext)].filter(Boolean).join(" ");
  if (!text) return null;
  const facts = Array.isArray(b.facts)
    ? (b.facts as { label?: unknown; value?: unknown }[]).map((f) => ({ label: s(f?.label), value: s(f?.value) })).filter((f) => f.label && f.value)
    : [];
  return {
    term: b.term,
    kind,
    text,
    inStory: s(b.inStory) || s(b.inContext) || undefined,
    example: s(b.example) || undefined,
    facts: facts.length ? facts : undefined,
  };
}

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
    const data = res.ok ? normaliseLive(body) : null;
    if (data) return { ok: true, data };
    // The Worker's own Hungarian message for rate limits and the daily cap; silent otherwise.
    const show = res.status === 429 || body?.error === "daily_cap";
    return { ok: false, message: show && typeof body?.message === "string" ? body.message : "" };
  } catch {
    return { ok: false, message: "" };
  } finally {
    clearTimeout(timer);
  }
}
