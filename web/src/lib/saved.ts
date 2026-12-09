"use client";

// Saved highlights. localStorage is always the immediate store; when the reader is signed in, sync.ts mirrors
// every change to their account and merges the two on sign-in.
export type SavedKind = "term" | "story";
export type Saved = { id: string; term: string; at: string; kind?: SavedKind };

const KEY = "p360-saved";
export const SAVED_EVENT = "p360:saved";
/** Detail of SAVED_EVENT: one item toggled by the reader, or `sync` when the whole list was replaced by a merge. */
export type SavedEventDetail = { id?: string; term?: string; kind?: SavedKind; saved?: boolean; sync?: boolean };

const kindOf = (s: Saved): SavedKind => s.kind ?? "term";
const same = (a: Saved, id: string, kind: SavedKind) => a.id === id && kindOf(a) === kind;

export function getSaved(): Saved[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? (list as Saved[]).filter((s) => s && typeof s.id === "string") : [];
  } catch {
    return [];
  }
}

export function isSaved(id: string, kind: SavedKind = "term") {
  return getSaved().some((s) => same(s, id, kind));
}

export function toggleSaved(id: string, term: string, kind: SavedKind = "term"): boolean {
  const list = getSaved();
  const exists = list.some((s) => same(s, id, kind));
  const item: Saved = { id, term, at: new Date().toISOString(), ...(kind === "term" ? {} : { kind }) };
  const next = exists ? list.filter((s) => !same(s, id, kind)) : [item, ...list];
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent<SavedEventDetail>(SAVED_EVENT, { detail: { id, term, kind, saved: !exists } }));
  return !exists;
}

/** Replaces the whole list (after merging with the account); listeners refresh without treating it as a new save. */
export function replaceSaved(list: Saved[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent<SavedEventDetail>(SAVED_EVENT, { detail: { sync: true } }));
}
