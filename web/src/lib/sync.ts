// Keeps this browser and the reader's account in step. localStorage is always written first (it works offline and
// without an account); on sign-in the two are merged as a union, nothing is lost, and the result is written to
// both. While signed in, every save, unsave or preference change is mirrored to the account.
import { emptyPrefs, normalizePrefs, PREFS_EVENT, type Prefs, type PrefsEventDetail } from "./prefs";
import { SAVED_EVENT, type Saved, type SavedEventDetail, type SavedKind } from "./saved";

/** The account side, as plain operations; `supabaseStore` implements it, the tests use an in-memory one. */
export interface RemoteStore {
  loadSaved(): Promise<Saved[]>;
  upsertSaved(items: Saved[]): Promise<void>;
  deleteSaved(kind: SavedKind, id: string): Promise<void>;
  loadPrefs(): Promise<Prefs | null>;
  savePrefs(p: Prefs): Promise<void>;
}

/** This browser's side; defaults to saved.ts and prefs.ts. */
export interface LocalStore {
  getSaved(): Saved[];
  replaceSaved(list: Saved[]): void;
  getPrefs(): Prefs;
  setPrefs(p: Prefs, detail?: PrefsEventDetail): void;
}

const keyOf = (s: Saved) => `${s.kind ?? "term"}:${s.id}`;

/** Union of both lists by kind + id; the earlier save time wins, newest first. */
export function mergeSaved(local: Saved[], remote: Saved[]): Saved[] {
  const out = new Map<string, Saved>();
  for (const s of [...remote, ...local]) {
    const k = keyOf(s);
    const had = out.get(k);
    if (!had || s.at < had.at) out.set(k, { ...s, term: s.term || had?.term || s.id });
  }
  return [...out.values()].sort((a, b) => b.at.localeCompare(a.at));
}

/** Union of every preference list (order: what this browser had first). */
export function mergePrefs(local: Prefs, remote: Prefs | null): Prefs {
  const r = remote ?? emptyPrefs();
  const u = <T extends string>(a: T[], b: T[]) => [...new Set([...a, ...b])];
  return normalizePrefs({
    outlets: u(local.outlets, r.outlets),
    authors: u(local.authors, r.authors),
    categories: u(local.categories, r.categories),
    topics: u(local.topics, r.topics),
  });
}

const samePrefs = (a: Prefs | null, b: Prefs) => JSON.stringify(a) === JSON.stringify(b);

/** On sign-in: merge, write the union locally, and send the account whatever it was missing. */
export async function syncOnSignIn(remote: RemoteStore, local: LocalStore): Promise<{ saved: Saved[]; prefs: Prefs }> {
  const [rSaved, rPrefs] = await Promise.all([remote.loadSaved(), remote.loadPrefs()]);
  const saved = mergeSaved(local.getSaved(), rSaved);
  const prefs = mergePrefs(local.getPrefs(), rPrefs);
  local.replaceSaved(saved);
  local.setPrefs(prefs, { sync: true });
  const have = new Set(rSaved.map(keyOf));
  const missing = saved.filter((s) => !have.has(keyOf(s)));
  await Promise.all([missing.length ? remote.upsertSaved(missing) : null, samePrefs(rPrefs, prefs) ? null : remote.savePrefs(prefs)]);
  return { saved, prefs };
}

/**
 * Mirrors the reader's own changes to the account until the returned function is called. Changes that came from
 * a merge (`sync`) are not sent back. Errors go to `onError`; the local copy stays correct either way.
 */
export function startMirroring(remote: RemoteStore, local: LocalStore, onError: (e: unknown) => void = () => {}, target: EventTarget = window): () => void {
  const onSaved = (e: Event) => {
    const d = (e as CustomEvent<SavedEventDetail>).detail ?? {};
    if (d.sync || !d.id) return;
    const kind = d.kind ?? "term";
    const op = d.saved
      ? remote.upsertSaved(local.getSaved().filter((s) => s.id === d.id && (s.kind ?? "term") === kind))
      : remote.deleteSaved(kind, d.id);
    op.catch(onError);
  };
  const onPrefs = (e: Event) => {
    if ((e as CustomEvent<PrefsEventDetail>).detail?.sync) return;
    remote.savePrefs(local.getPrefs()).catch(onError);
  };
  target.addEventListener(SAVED_EVENT, onSaved);
  target.addEventListener(PREFS_EVENT, onPrefs);
  return () => {
    target.removeEventListener(SAVED_EVENT, onSaved);
    target.removeEventListener(PREFS_EVENT, onPrefs);
  };
}

/** Minimal shape of the Supabase query builder used below. */
type Q = PromiseLike<{ data: unknown; error: { message: string } | null }> & Record<string, (...a: unknown[]) => Q>;
export interface DataClient {
  from(table: string): Q;
}

const check = ({ error }: { error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
};

/** RemoteStore on the saved_items and preferences tables (Row Level Security limits both to the signed-in user). */
export function supabaseStore(client: DataClient, userId: string): RemoteStore {
  return {
    async loadSaved() {
      const res = await client.from("saved_items").select("kind,item_id,label,saved_at");
      check(res);
      return ((res.data ?? []) as { kind: SavedKind; item_id: string; label: string; saved_at: string }[]).map((r) => ({
        id: r.item_id,
        term: r.label,
        at: r.saved_at,
        ...(r.kind === "term" ? {} : { kind: r.kind }),
      }));
    },
    async upsertSaved(items) {
      const rows = items.map((s) => ({ user_id: userId, kind: s.kind ?? "term", item_id: s.id, label: s.term.slice(0, 300), saved_at: s.at }));
      check(await client.from("saved_items").upsert(rows, { onConflict: "user_id,kind,item_id" }));
    },
    async deleteSaved(kind, id) {
      check(await client.from("saved_items").delete().eq("kind", kind).eq("item_id", id));
    },
    async loadPrefs() {
      const res = await client.from("preferences").select("outlets,authors,categories,topics").maybeSingle();
      check(res);
      return res.data ? normalizePrefs(res.data) : null;
    },
    async savePrefs(p) {
      check(await client.from("preferences").upsert({ user_id: userId, ...p, updated_at: new Date().toISOString() }, { onConflict: "user_id" }));
    },
  };
}
