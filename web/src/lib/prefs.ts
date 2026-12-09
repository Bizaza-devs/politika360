"use client";

// What the reader cares about: outlets, authors, categories and topics. Stored in this browser first (works
// without an account); sync.ts mirrors it to the account when signed in.
import type { Category } from "./types";

export type Prefs = { outlets: string[]; authors: string[]; categories: Category[]; topics: string[] };
export type PrefKey = keyof Prefs;

const KEY = "p360-prefs";
export const PREFS_EVENT = "p360:prefs";
/** Detail of PREFS_EVENT: `sync` when the change came from a merge with the account, not from the reader. */
export type PrefsEventDetail = { sync?: boolean };

export const emptyPrefs = (): Prefs => ({ outlets: [], authors: [], categories: [], topics: [] });
const CATEGORIES: Category[] = ["Magyarország", "EU", "Világ"];
const strings = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && x.trim() !== ""))] : []);

/** Cleans anything read from storage or the database into a valid Prefs. */
export function normalizePrefs(raw: unknown): Prefs {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    outlets: strings(o.outlets),
    authors: strings(o.authors),
    categories: strings(o.categories).filter((c): c is Category => (CATEGORIES as string[]).includes(c)),
    topics: strings(o.topics),
  };
}

export const hasPrefs = (p: Prefs) => p.outlets.length + p.authors.length + p.categories.length + p.topics.length > 0;

export function getPrefs(): Prefs {
  try {
    return normalizePrefs(JSON.parse(localStorage.getItem(KEY) ?? "{}"));
  } catch {
    return emptyPrefs();
  }
}

export function setPrefs(p: Prefs, detail: PrefsEventDetail = {}) {
  const clean = normalizePrefs(p);
  localStorage.setItem(KEY, JSON.stringify(clean));
  window.dispatchEvent(new CustomEvent<PrefsEventDetail>(PREFS_EVENT, { detail }));
}

/** Adds or removes one value of one kind (an outlet id, an author, a category or a topic). */
export function togglePref(key: PrefKey, value: string) {
  const p = getPrefs();
  const list = p[key] as string[];
  const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  setPrefs({ ...p, [key]: next });
}
