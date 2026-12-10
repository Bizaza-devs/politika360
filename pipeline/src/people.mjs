// Finds the politicians of content/politicians/index.json in story text.
//
// Matching is on full names only ("Magyar Péter", never "Magyar" alone, which is also an ordinary word), in base
// form or with a Hungarian case ending glued on: "Magyar Pétert", "Magyar Péterhez", "Bujdosó Andreát",
// "Orbán Viktorral", "Vitézy Dáviddal". Extra spellings (e.g. a nickname used by the outlets) go in `aliases`.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const PEOPLE_INDEX = join(here, "..", "..", "content", "politicians", "index.json");

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const LETTER = "\\p{L}";

/** A regex for one name: base form, a final a/e lengthened (Andrea -> Andreát), any lowercase ending after it. */
export function nameRegex(name) {
  const n = name.trim();
  const stem = /[ae]$/.test(n) ? `(?:${esc(n)}|${esc(n.slice(0, -1))}${n.endsWith("a") ? "á" : "é"})` : esc(n);
  return new RegExp(`(?<!${LETTER})${stem}(?:-?[a-záéíóöőúüű]{0,6})(?!${LETTER})`, "u");
}

/** Loads the people index; returns [] when the file is missing (the pipeline must never fail because of it). */
export function loadPeople(path = PEOPLE_INDEX) {
  if (!existsSync(path)) return [];
  try {
    const doc = JSON.parse(readFileSync(path, "utf8"));
    return (doc.people ?? []).map((p) => ({ slug: p.slug, names: [p.name, ...(p.aliases ?? [])] }));
  } catch {
    return [];
  }
}

/** Compiles the people list once: [{ slug, res: RegExp[] }]. */
export function compilePeople(people) {
  return people.map((p) => ({ slug: p.slug, res: p.names.map(nameRegex) }));
}

/** Slugs of the people named in the texts, in index order, without duplicates. */
export function mentions(texts, compiled) {
  const text = texts.filter(Boolean).join("\n");
  return compiled.filter((p) => p.res.some((re) => re.test(text))).map((p) => p.slug);
}

/** Every text of a public story the reader sees: headlines of all reports, and the written-out text. */
export function storyTexts(s) {
  const ai = s.ai;
  return [
    s.title,
    ...(s.reports ?? []).map((r) => r.title),
    ...(ai ? [ai.headline, ai.lede, ...(ai.body ?? []), ...(ai.views ?? []).flatMap((v) => v.sentences ?? [])] : []),
  ];
}
