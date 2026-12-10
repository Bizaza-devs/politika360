// Checks a politician page (content/politicians/<slug>.json) under the same rules as the pipeline's write-ups:
// every timeline sentence cites at least one of its period's sources, no stock phrases (BANNED), no loaded words or
// party labels in our own voice (LOADED, PARTY_LABEL, see gemini.mjs), short titles, 2-4 sentences a period, and
// periods in time order. Used by the unit tests and by `node scripts/check-politicians.mjs`.
import { BANNED, ownVoiceHit } from "./gemini.mjs";

const YEAR = /^\d{4}(-\d{2}(-\d{2})?)?$/;
const HTTP = /^https:\/\/[^\s]+$/;

/** Problems with one politician document, as readable strings; [] means it passes. */
export function checkPolitician(doc) {
  const out = [];
  const at = (i, msg) => out.push(`${doc.slug ?? "?"} period ${i + 1}: ${msg}`);
  if (!doc.slug || !doc.name) out.push("missing slug or name");
  if (doc.photo && (!doc.photo.author || !doc.photo.licence || !HTTP.test(doc.photo.page ?? ""))) out.push(`${doc.slug}: photo without author, licence or page`);
  const tl = doc.timeline ?? [];
  if (!Array.isArray(tl)) return [...out, `${doc.slug}: timeline is not a list`];
  let prevFrom = "";
  tl.forEach((p, i) => {
    if (!YEAR.test(String(p.from ?? ""))) at(i, `bad "from" ${p.from}`);
    if (p.to != null && !YEAR.test(String(p.to))) at(i, `bad "to" ${p.to}`);
    if (p.to != null && String(p.to) < String(p.from)) at(i, "ends before it starts");
    if (String(p.from) < prevFrom) at(i, "periods are not in time order");
    prevFrom = String(p.from ?? "");
    const title = String(p.title ?? "");
    if (title.length < 4 || title.length > 70) at(i, `title must be 4-70 characters: "${title}"`);
    const sources = p.sources ?? [];
    if (!sources.length) at(i, "no sources");
    sources.forEach((s, k) => {
      if (!HTTP.test(s.url ?? "") || !s.publisher || !s.title) at(i, `source ${k} needs publisher, title and an https url`);
    });
    const sentences = p.sentences ?? [];
    if (sentences.length < 2 || sentences.length > 4) at(i, `needs 2-4 sentences, has ${sentences.length}`);
    for (const s of [{ text: title, refs: [0], isTitle: true }, ...sentences]) {
      const text = String(s.text ?? "");
      if (!s.isTitle) {
        if (!Array.isArray(s.refs) || !s.refs.length) at(i, `sentence cites no source: "${text}"`);
        else if (s.refs.some((r) => !Number.isInteger(r) || r < 0 || r >= sources.length)) at(i, `sentence cites a missing source: "${text}"`);
        if (!/[.!?…]$/.test(text.trim())) at(i, `sentence does not end with punctuation: "${text}"`);
      }
      const banned = BANNED.find((re) => re.test(text));
      if (banned) at(i, `stock phrase ${banned}: "${text}"`);
      const hit = ownVoiceHit(text);
      if (hit) at(i, `loaded word or label "${hit}" in our own voice: "${text}"`);
    }
  });
  return out;
}
