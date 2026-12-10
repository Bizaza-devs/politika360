"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import Link from "next/link";
import { asset } from "@/lib/asset";
import { MIN_PASSWORD } from "@/lib/auth";
import { prefOptions } from "@/lib/personalize";
import { emptyPrefs, getPrefs, hasPrefs, PREFS_EVENT, setPrefs, togglePref, type PrefKey, type Prefs } from "@/lib/prefs";
import { toggleSaved, type Saved } from "@/lib/saved";
import type { Category, Feed } from "@/lib/types";
import type { AccountState, useAccount } from "@/lib/useAccount";

const CATEGORIES: Category[] = ["Magyarország", "EU", "Világ"];
const SHOWN = 24; // authors and topics listed before the filter is needed

function Chip({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: ReactNode; label?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      className={`rounded-full border-[1.5px] border-ink px-2.5 py-0.5 font-head text-[13px] font-semibold ${on ? "bg-ink text-paper" : "bg-paper hover:bg-marker"}`}
    >
      {children}
    </button>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="mt-4">
      <legend className="font-head text-[13px] font-bold">{title}</legend>
      {hint && <p className="font-text text-[13.5px] italic leading-snug text-ink-soft">{hint}</p>}
      <div className="mt-1.5 flex flex-wrap gap-1.5">{children}</div>
    </fieldset>
  );
}

/** Saved terms (and stories): open or remove them. */
export function SavedPanel({ saved, onClose }: { saved: Saved[]; onClose: () => void }) {
  if (saved.length === 0)
    return <p className="mt-1 font-text text-[15px] italic text-ink-soft">Még üres. Nyiss meg egy magyarázatot, és nyomd meg a „Mentés” gombot.</p>;
  return (
    <ul className="mt-1 flex flex-wrap gap-1.5">
      {saved.map((s) => (
        <li key={`${s.kind ?? "term"}:${s.id}`} className="flex items-center rounded-full border-[1.5px] border-ink bg-paper">
          {s.kind === "story" ? (
            <Link href={`/hir/${s.id}/`} onClick={onClose} className="py-1 pl-3 pr-1 font-head text-[13px] font-semibold hover:underline">
              {s.term}
            </Link>
          ) : (
            <button
              className="py-1 pl-3 pr-1 font-head text-[13px] font-semibold hover:underline"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("p360:open-term", { detail: s.id }));
                onClose();
              }}
            >
              {s.term}
            </button>
          )}
          <button
            aria-label={`${s.term} törlése`}
            className="mr-1 rounded-full p-0.5 text-ink-soft hover:bg-mist hover:text-ink"
            onClick={() => toggleSaved(s.id, s.term, s.kind ?? "term")}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Outlets, authors, categories and topics, picked from what the feed actually contains. Works without an account. */
export function PrefsPanel({ signedIn }: { signedIn: boolean }) {
  const [prefs, setLocal] = useState<Prefs>(emptyPrefs);
  const [feed, setFeed] = useState<Feed | null | "error">(null);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    const sync = () => setLocal(getPrefs());
    sync();
    window.addEventListener(PREFS_EVENT, sync);
    return () => window.removeEventListener(PREFS_EVENT, sync);
  }, []);
  useEffect(() => {
    let alive = true;
    fetch(asset("/data/articles.json"))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((f: Feed) => alive && setFeed(f))
      .catch(() => alive && setFeed("error"));
    return () => {
      alive = false;
    };
  }, []);

  const opts = useMemo(() => prefOptions(feed && feed !== "error" ? feed : null), [feed]);
  const q = filter.trim().toLocaleLowerCase("hu");
  const match = (s: string) => !q || s.toLocaleLowerCase("hu").includes(q);
  const toggle = (k: PrefKey, v: string) => togglePref(k, v);
  // Chosen values stay visible even when they are no longer in today's feed.
  const authors = [...new Set([...prefs.authors, ...opts.authors.map((a) => a.name)])].filter(match);
  const topics = [...new Set([...prefs.topics, ...opts.topics.map((t) => t.term)])].filter(match);

  return (
    <div>
      <p className="font-text text-[14.5px] leading-snug text-ink-soft">
        Ezek hírei kerülnek előre a „Neked” részben. {signedIn ? "A fiókodban is megvan, csak te látod." : "Csak ebben a böngészőben tároljuk."}
      </p>
      <Group title="Rovatok">
        {CATEGORIES.map((c) => (
          <Chip key={c} on={prefs.categories.includes(c)} onClick={() => toggle("categories", c)}>
            {c}
          </Chip>
        ))}
      </Group>
      {feed === null ? (
        <p className="mt-4 font-text text-[14px] italic text-ink-soft">A lapok és témák betöltése…</p>
      ) : feed === "error" ? (
        <p className="mt-4 font-text text-[14px] italic text-ink-soft">A lapok listáját most nem tudtuk betölteni.</p>
      ) : (
        <>
          <Group title="Lapok és források">
            {opts.outlets.map((o) => (
              <Chip key={o.id} on={prefs.outlets.includes(o.id)} onClick={() => toggle("outlets", o.id)}>
                {o.name}
              </Chip>
            ))}
          </Group>
          <label className="mt-4 block">
            <span className="font-head text-[13px] font-bold">Szerző vagy téma keresése</span>
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="pl. költségvetés"
              className="mt-1 w-full rounded-lg border-2 border-ink bg-paper px-3 py-1.5 font-text text-[15px]"
            />
          </label>
          <Group title="Szerzők" hint={opts.authors.length ? undefined : "A mai cikkeknél egyik lap sem adott meg szerzőt."}>
            {authors.slice(0, q ? 60 : SHOWN).map((a) => (
              <Chip key={a} on={prefs.authors.includes(a)} onClick={() => toggle("authors", a)}>
                {a}
              </Chip>
            ))}
          </Group>
          <Group title="Témák" hint={opts.topics.length ? "A kiírt hírek fogalmai; a cím és a szöveg alapján keressük." : undefined}>
            {topics.slice(0, q ? 60 : SHOWN).map((t) => (
              <Chip key={t} on={prefs.topics.includes(t)} onClick={() => toggle("topics", t)}>
                {t}
              </Chip>
            ))}
            {q.length >= 3 && !topics.some((t) => t.toLocaleLowerCase("hu") === q) && (
              <Chip on={false} onClick={() => toggle("topics", filter.trim())} label={`${filter.trim()} hozzáadása témaként`}>
                + {filter.trim()}
              </Chip>
            )}
          </Group>
        </>
      )}
      {hasPrefs(prefs) && (
        <button type="button" onClick={() => setPrefs(emptyPrefs())} className="mt-4 font-head text-[13px] font-semibold text-ink-soft underline underline-offset-[3px] hover:text-ink">
          Mindet törlöm
        </button>
      )}
    </div>
  );
}

type Account = ReturnType<typeof useAccount>;

/** Sign in with a username and password, or create an account; explains what happens to a forgotten password. */
export function AuthPanel({ account }: { account: Account }) {
  const { state } = account;
  if (state.status === "off")
    return (
      <p className="font-text text-[15px] leading-snug text-ink-soft">
        A fiókok hamarosan jönnek. Addig a mentéseidet és a beállításaidat ebben a böngészőben őrizzük, belépés nélkül is.
      </p>
    );
  if (state.status === "loading") return <p className="font-text text-[15px] italic text-ink-soft">Betöltés…</p>;
  if (state.status === "signedIn") return <SignedIn account={account} state={state} />;
  return <SignInForm account={account} />;
}

function SignedIn({ account, state }: { account: Account; state: Extract<AccountState, { status: "signedIn" }> }) {
  return (
    <div>
      <p className="font-head text-[15px]">
        Belépve: <strong data-username>{state.username}</strong>
      </p>
      <p className="mt-1 font-text text-[14.5px] leading-snug text-ink-soft">
        A mentéseid és a beállításaid a fiókodban is megvannak, és ebben a böngészőben is. Kilépés után itt maradnak.
      </p>
      {state.syncError && <p className="mt-2 font-text text-[14px] text-ink">{state.syncError}</p>}
      <button type="button" onClick={() => void account.signOut()} className="mt-3 rounded-full border-2 border-ink px-4 py-1.5 font-head text-[14px] font-bold hover:bg-marker">
        Kilépés
      </button>
    </div>
  );
}

function SignInForm({ account }: { account: Account }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = mode === "in" ? await account.signIn(username, password) : await account.signUp(username, password, email);
    setBusy(false);
    if (!res.ok) setError(res.error);
    else setPassword("");
  };

  const field = "mt-1 w-full rounded-lg border-2 border-ink bg-paper px-3 py-1.5 font-text text-[15px]";
  return (
    <form onSubmit={submit} noValidate>
      <div role="group" aria-label="Belépés vagy regisztráció" className="flex gap-1">
        {(["in", "up"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m);
              setError("");
            }}
            className={`rounded-full px-3 py-1 font-head text-[13px] font-bold ${mode === m ? "bg-ink text-paper" : "hover:bg-mist"}`}
          >
            {m === "in" ? "Belépés" : "Új fiók"}
          </button>
        ))}
      </div>
      <label className="mt-3 block">
        <span className="font-head text-[13px] font-bold">Felhasználónév</span>
        <input
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={3}
          maxLength={20}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className={field}
        />
        {mode === "up" && <span className="font-text text-[13px] text-ink-soft">3–20 karakter: kisbetű, szám, pont, kötőjel, aláhúzás.</span>}
      </label>
      <label className="mt-2 block">
        <span className="font-head text-[13px] font-bold">Jelszó</span>
        <input
          name="password"
          type="password"
          autoComplete={mode === "in" ? "current-password" : "new-password"}
          required
          minLength={MIN_PASSWORD}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={field}
        />
        {mode === "up" && <span className="font-text text-[13px] text-ink-soft">Legalább {MIN_PASSWORD} karakter.</span>}
      </label>
      {mode === "up" && (
        <label className="mt-2 block">
          <span className="font-head text-[13px] font-bold">E-mail a jelszó visszaállításához (nem kötelező)</span>
          <input name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          <span className="font-text text-[13px] text-ink-soft">Csak te és a szerkesztők látják; hírlevelet nem küldünk rá.</span>
        </label>
      )}
      {error && (
        <p role="alert" className="mt-2 font-text text-[14px] font-semibold text-ink">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="mt-3 w-full rounded-full bg-ink px-4 py-2 font-head text-[15px] font-bold text-paper hover:bg-ink/85 disabled:opacity-60">
        {busy ? "Egy pillanat…" : mode === "in" ? "Belépek" : "Létrehozom a fiókot"}
      </button>
      <details className="mt-3 font-text text-[14px] leading-snug text-ink-soft">
        <summary className="cursor-pointer font-head text-[13px] font-semibold text-ink">Elfelejtett jelszó?</summary>
        <p className="mt-1.5">
          A belépéshez nem kell e-mail-cím, ezért automatikus jelszó-visszaállítás nincs. Ha a regisztrációnál megadtál
          e-mail-címet, írj a szerkesztőknek arról a címről, és ellenőrzés után visszaállítjuk. E-mail nélkül a fiókot nem
          tudjuk visszaadni: hozz létre újat. A mentéseid ebben a böngészőben megmaradnak, és az új fiókba is átkerülnek.
        </p>
      </details>
    </form>
  );
}
