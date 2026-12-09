import { describe, expect, it } from "vitest";
import { emptyPrefs, PREFS_EVENT, type Prefs } from "@/lib/prefs";
import { SAVED_EVENT, type Saved } from "@/lib/saved";
import { mergePrefs, mergeSaved, startMirroring, supabaseStore, syncOnSignIn, type DataClient, type LocalStore, type RemoteStore } from "@/lib/sync";

const s = (id: string, at: string, kind?: "story"): Saved => ({ id, term: id.toUpperCase(), at, ...(kind ? { kind } : {}) });

function memoryRemote(saved: Saved[] = [], prefs: Prefs | null = null) {
  const log: string[] = [];
  const db = { saved: [...saved], prefs };
  const remote: RemoteStore = {
    loadSaved: async () => [...db.saved],
    upsertSaved: async (items) => {
      log.push(`upsert ${items.map((i) => i.id).join(",")}`);
      for (const i of items) db.saved = [...db.saved.filter((x) => !(x.id === i.id && (x.kind ?? "term") === (i.kind ?? "term"))), i];
    },
    deleteSaved: async (kind, id) => {
      log.push(`delete ${kind}:${id}`);
      db.saved = db.saved.filter((x) => !(x.id === id && (x.kind ?? "term") === kind));
    },
    loadPrefs: async () => db.prefs,
    savePrefs: async (p) => {
      log.push("prefs");
      db.prefs = p;
    },
  };
  return { remote, db, log };
}

function memoryLocal(saved: Saved[] = [], prefs: Prefs = emptyPrefs()) {
  const st = { saved, prefs, syncFlags: [] as boolean[] };
  const local: LocalStore = {
    getSaved: () => st.saved,
    replaceSaved: (l) => (st.saved = l),
    getPrefs: () => st.prefs,
    setPrefs: (p, d) => {
      st.prefs = p;
      st.syncFlags.push(Boolean(d?.sync));
    },
  };
  return { local, st };
}

describe("merging", () => {
  it("unions saved items by kind and id, keeping the earlier save, newest first", () => {
    const merged = mergeSaved([s("kata", "2026-12-02"), s("x", "2026-12-05"), s("x", "2026-12-04", "story")], [s("kata", "2026-12-01"), s("eu", "2026-12-03")]);
    expect(merged.map((m) => `${m.kind ?? "term"}:${m.id}@${m.at}`)).toEqual(["term:x@2026-12-05", "story:x@2026-12-04", "term:eu@2026-12-03", "term:kata@2026-12-01"]);
  });
  it("unions every preference list without duplicates", () => {
    const p = mergePrefs({ outlets: ["telex"], authors: ["A"], categories: ["EU"], topics: ["kata"] }, { outlets: ["index", "telex"], authors: [], categories: ["EU", "Világ"], topics: [] });
    expect(p).toEqual({ outlets: ["telex", "index"], authors: ["A"], categories: ["EU", "Világ"], topics: ["kata"] });
    expect(mergePrefs(emptyPrefs(), null)).toEqual(emptyPrefs());
  });
});

describe("syncOnSignIn", () => {
  it("loses nothing: the union lands in both places and only the missing rows are sent", async () => {
    const { remote, db, log } = memoryRemote([s("eu", "2026-12-03")], { outlets: ["index"], authors: [], categories: [], topics: [] });
    const { local, st } = memoryLocal([s("kata", "2026-12-02")], { outlets: ["telex"], authors: [], categories: ["EU"], topics: [] });
    await syncOnSignIn(remote, local);
    expect(st.saved.map((x) => x.id)).toEqual(["eu", "kata"]);
    expect(db.saved.map((x) => x.id).sort()).toEqual(["eu", "kata"]);
    expect(st.prefs.outlets).toEqual(["telex", "index"]);
    expect(db.prefs).toEqual(st.prefs);
    expect(st.syncFlags).toEqual([true]); // marked as a merge, so it is not mirrored back
    expect(log).toEqual(["upsert kata", "prefs"]);
  });
  it("sends nothing when the account already has everything", async () => {
    const prefs = { outlets: ["telex"], authors: [], categories: [], topics: [] } as Prefs;
    const { remote, log } = memoryRemote([s("kata", "2026-12-02")], prefs);
    const { local } = memoryLocal([s("kata", "2026-12-02")], prefs);
    await syncOnSignIn(remote, local);
    expect(log).toEqual([]);
  });
});

describe("startMirroring", () => {
  it("mirrors the reader's saves, unsaves and preference changes, but not merges", async () => {
    const { remote, log } = memoryRemote();
    const { local, st } = memoryLocal();
    const target = new EventTarget();
    const stop = startMirroring(remote, local, undefined, target);
    st.saved = [s("kata", "2026-12-09")];
    target.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { id: "kata", term: "kata", saved: true } }));
    target.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { id: "kata", term: "kata", saved: false } }));
    target.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: { sync: true } }));
    target.dispatchEvent(new CustomEvent(PREFS_EVENT, { detail: {} }));
    target.dispatchEvent(new CustomEvent(PREFS_EVENT, { detail: { sync: true } }));
    await Promise.resolve();
    expect(log).toEqual(["upsert kata", "delete term:kata", "prefs"]);
    stop();
    target.dispatchEvent(new CustomEvent(PREFS_EVENT, { detail: {} }));
    expect(log).toHaveLength(3);
  });
  it("reports a failed write without throwing", async () => {
    const { remote } = memoryRemote();
    remote.savePrefs = async () => Promise.reject(new Error("offline"));
    const errors: unknown[] = [];
    const target = new EventTarget();
    startMirroring(remote, memoryLocal().local, (e) => errors.push(e), target);
    target.dispatchEvent(new CustomEvent(PREFS_EVENT, { detail: {} }));
    await new Promise((r) => setTimeout(r, 0));
    expect(errors).toHaveLength(1);
  });
});

describe("supabaseStore", () => {
  /** A query-builder stand-in that records the chain and resolves to `result`. */
  function fakeClient(result: { data: unknown; error: { message: string } | null }) {
    const chain: unknown[][] = [];
    const q: Record<string, unknown> = {};
    for (const m of ["select", "upsert", "delete", "eq", "maybeSingle"]) q[m] = (...a: unknown[]) => (chain.push([m, ...a]), q);
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve(result).then(ok);
    const client = { from: (t: string) => (chain.push(["from", t]), q) } as unknown as DataClient;
    return { client, chain };
  }
  it("maps rows both ways and always writes the signed-in user's id", async () => {
    const { client, chain } = fakeClient({ data: [{ kind: "story", item_id: "s-1", label: "Hír", saved_at: "2026-12-09" }], error: null });
    const store = supabaseStore(client, "u1");
    expect(await store.loadSaved()).toEqual([{ id: "s-1", term: "Hír", at: "2026-12-09", kind: "story" }]);
    await store.upsertSaved([s("kata", "2026-12-09")]);
    expect(chain).toContainEqual(["upsert", [{ user_id: "u1", kind: "term", item_id: "kata", label: "KATA", saved_at: "2026-12-09" }], { onConflict: "user_id,kind,item_id" }]);
    await store.deleteSaved("term", "kata");
    expect(chain.slice(-3)).toEqual([["delete"], ["eq", "kind", "term"], ["eq", "item_id", "kata"]]);
  });
  it("throws on a database error so the caller can show it", async () => {
    const { client } = fakeClient({ data: null, error: { message: "permission denied" } });
    await expect(supabaseStore(client, "u1").loadPrefs()).rejects.toThrow("permission denied");
  });
});
