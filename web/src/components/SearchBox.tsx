"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { asset } from "@/lib/asset";
import { search } from "@/lib/search";
import type { SearchItem } from "@/lib/searchIndex";

const KINDS: [SearchItem["k"], string][] = [
  ["ember", "Politikusok"],
  ["fogalom", "Fogalmak"],
  ["alap", "Alapok"],
  ["orszag", "Országok"],
  ["hir", "Hírek"],
  ["kulfold", "Hírek más országokból"],
];
const dateFmt = new Intl.DateTimeFormat("hu-HU", { year: "numeric", month: "long", day: "numeric", timeZone: "Europe/Budapest" });
const STEP = 8;

/** Search over everything on the site. The index is a static file; what you type never leaves the browser. */
export function SearchBox() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<SearchItem[] | "error" | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());

  useEffect(() => {
    const t = window.setTimeout(() => setQ(new URLSearchParams(window.location.search).get("q") ?? ""), 0);
    fetch(asset("/data/search.json"))
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setItems)
      .catch(() => setItems("error"));
    return () => window.clearTimeout(t);
  }, []);

  const type = (v: string) => {
    setQ(v);
    setOpen(new Set());
    history.replaceState(null, "", v.trim() ? `?q=${encodeURIComponent(v.trim())}` : window.location.pathname);
  };
  const found = useMemo(() => (Array.isArray(items) ? search(items, q) : []), [items, q]);
  const asked = q.trim().length >= 2;

  return (
    <div>
      <label htmlFor="kereso" className="sr-only">
        Mit keresel?
      </label>
      <input
        id="kereso"
        type="search"
        autoFocus
        value={q}
        onChange={(e) => type(e.target.value)}
        placeholder="pl. költségvetés, Vitézy, Bulgária"
        className="block h-14 w-full rounded-xl border-2 border-ink bg-paper px-5 font-head text-[19px] placeholder:text-ink-soft/80"
      />
      <p className="mt-3 font-head text-[14px] text-ink-soft" role="status">
        {items === "error"
          ? "A kereső most nem töltődött be. Frissítsd az oldalt."
          : !asked
            ? "Keress hírre, politikusra, fogalomra, témára vagy országra. Ékezet nélkül is megy."
            : items === null
              ? "Betöltöm a keresőt…"
              : found.length
                ? `${found.length} találat`
                : "Erre nincs találat. Próbáld rövidebben, például egy névvel."}
      </p>
      {KINDS.map(([k, title]) => {
        const list = found.filter((i) => i.k === k);
        if (!list.length) return null;
        const shown = open.has(k) ? list : list.slice(0, STEP);
        return (
          <section key={k} aria-labelledby={`talalat-${k}`} data-results={k} className="mt-9">
            <h2 id={`talalat-${k}`} className="border-b-2 border-ink pb-1.5 font-head text-[20px] font-extrabold tracking-[-0.015em]">
              {title}
            </h2>
            <ul>
              {shown.map((i, n) => (
                <li key={`${i.u}-${n}`} className="border-b border-ink/15 py-3.5">
                  {k === "fogalom" ? (
                    <h3 className="font-head text-[18px] font-bold">{i.t}</h3>
                  ) : (
                    <Link href={i.u} className="font-head text-[18px] font-bold leading-snug decoration-2 underline-offset-[4px] hover:underline">
                      {i.t}
                    </Link>
                  )}
                  {i.x && <p className="mt-1 font-text text-[16.5px] leading-snug text-ink-soft">{i.x}</p>}
                  {i.d && (
                    <time dateTime={i.d} className="mt-1 block font-head text-[13px] text-ink-soft">
                      {dateFmt.format(new Date(`${i.d}T12:00:00Z`))}
                    </time>
                  )}
                </li>
              ))}
            </ul>
            {list.length > shown.length && (
              <button type="button" onClick={() => setOpen((s) => new Set(s).add(k))} className="mt-3 rounded-full border-2 border-ink px-5 py-2 font-head text-[14px] font-bold hover:bg-marker">
                Mind mutatása <span className="font-semibold text-ink-soft">({list.length - shown.length})</span>
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}
