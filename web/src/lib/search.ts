import type { SearchItem } from "./searchIndex";

/** Lower case, no accents: "koltsegvetes" finds "költségvetés". */
export const fold = (s: string) =>
  s
    .toLocaleLowerCase("hu")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

/**
 * Every word of the query has to start a word in the title or the text. Titles count more than text, whole words
 * more than beginnings; among equals the newest comes first.
 */
export function search(items: SearchItem[], query: string): SearchItem[] {
  const words = fold(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!words.length || words.join("").length < 2) return [];
  const score = (it: SearchItem) => {
    const title = fold(it.t).split(/[^\p{L}\p{N}]+/u);
    const text = fold(it.x ?? "").split(/[^\p{L}\p{N}]+/u);
    let total = 0;
    for (const w of words) {
      const s = title.includes(w) ? 6 : title.some((t) => t.startsWith(w)) ? 4 : text.includes(w) ? 2 : text.some((t) => t.startsWith(w)) ? 1 : 0;
      if (!s) return 0;
      total += s;
    }
    return total + (it.k === "hir" || it.k === "kulfold" ? 0 : 3);
  };
  return items
    .map((it) => ({ it, s: score(it) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s || (b.it.d ?? "").localeCompare(a.it.d ?? ""))
    .map((r) => r.it);
}
