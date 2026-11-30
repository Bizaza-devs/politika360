"use client";

// Saved highlights live only in this browser (localStorage) until accounts launch.
export type Saved = { id: string; term: string; at: string };

const KEY = "p360-saved";
export const SAVED_EVENT = "p360:saved";

export function getSaved(): Saved[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Saved[];
  } catch {
    return [];
  }
}

export function isSaved(id: string) {
  return getSaved().some((s) => s.id === id);
}

export function toggleSaved(id: string, term: string): boolean {
  const list = getSaved();
  const exists = list.some((s) => s.id === id);
  const next = exists ? list.filter((s) => s.id !== id) : [{ id, term, at: new Date().toISOString() }, ...list];
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { id, saved: !exists } }));
  return !exists;
}
