"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Minus, Plus, X } from "lucide-react";
import { asset } from "@/lib/asset";
import { useRegion } from "@/lib/useRegion";
import { newsPath, peoplePath, REGION_COUNTRIES } from "../region/countryList";
import type { GlobeData } from "./geo";
import type { Fill, GlobeHandle } from "./scene";

export type Source = { publisher: string; url: string };
export type Conflict = {
  id: string; name: string; lat: number; lng: number; countries: string[]; level: "major" | "minor"; since: string;
  deaths: Record<string, string>; status: string[]; sides?: { name: string; support?: string }[]; sources: Source[];
  /** Shown first on the page, opened. */
  featured?: boolean;
  /** Date of the last check of this entry, as shown (the page formats it). */
  updatedAt?: string;
  /** The longer story. `src` points into `sources`, counted from 1. */
  summary?: string; timeline?: { date: string; text: string; src: number[] }[]; views?: { who: string; text: string; src: number[] }[]; open?: string[];
};
export type Alliance = { id: string; name: string; members: string[]; partial?: string[]; note: string; sources: Source[] };
type Selection = { kind: "conflict"; id: string } | { kind: "country"; code: string } | null;

const WAR = "#ff5a36";
const ALLIANCE = "#4f9dff";
const PICKED = "#ffffff";
const chip = "shrink-0 rounded-full border px-3.5 py-2 font-head text-[14px] font-bold";
const site = new Set(REGION_COUNTRIES.map((c) => c.code));

export function SourceLinks({ sources, numbered }: { sources: Source[]; numbered?: boolean }) {
  return (
    <ul className="mt-3 space-y-1 font-head text-[13px]">
      {sources.map((s, i) => (
        <li key={s.url}>
          {numbered && <span className="mr-1 tabular-nums opacity-70">{i + 1}.</span>}
          <a href={s.url} target="_blank" rel="noopener" className="underline underline-offset-2">
            {s.publisher} <ArrowUpRight className="inline h-3 w-3" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** The numbers after a statement: each opens the source it rests on. */
function Refs({ src, sources }: { src: number[]; sources: Source[] }) {
  return (
    <span className="ml-1 whitespace-nowrap font-head text-[12px]">
      {src.map((n) => (
        <a key={n} href={sources[n - 1].url} target="_blank" rel="noopener" aria-label={`Forrás: ${sources[n - 1].publisher}`} className="mr-1 underline underline-offset-2 opacity-80">
          [{n}]
        </a>
      ))}
    </span>
  );
}

const subhead = "mt-6 border-t border-current/20 pt-4 font-head text-[16px] font-extrabold";

/** Background, timeline, positions and open questions of a conflict, when the entry has them. */
function ConflictStory({ c }: { c: Conflict }) {
  return (
    <>
      {c.summary && (
        <>
          <h3 className={subhead}>Miről szól?</h3>
          <p className="mt-2 font-text text-[17px] leading-[1.45]">{c.summary}</p>
        </>
      )}
      {c.timeline && (
        <>
          <h3 className={subhead}>Hogyan jutottunk ide?</h3>
          <ol className="mt-3 space-y-3 border-l-2 border-current/25 pl-4">
            {c.timeline.map((t) => (
              <li key={t.date + t.text}>
                <span className="block font-head text-[13px] font-bold">{t.date}</span>
                <span className="font-text text-[16px] leading-[1.45]">{t.text}</span>
                <Refs src={t.src} sources={c.sources} />
              </li>
            ))}
          </ol>
        </>
      )}
      {c.views && (
        <>
          <h3 className={subhead}>Ki mit mond?</h3>
          <ul className="mt-3 space-y-3">
            {c.views.map((v) => (
              <li key={v.who}>
                <span className="block font-head text-[14px] font-bold">{v.who}</span>
                <span className="font-text text-[16px] leading-[1.45]">{v.text}</span>
                <Refs src={v.src} sources={c.sources} />
              </li>
            ))}
          </ul>
        </>
      )}
      {c.open && (
        <>
          <h3 className={subhead}>Amit még nem tudni</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 font-text text-[16px] leading-[1.45]">
            {c.open.map((o) => <li key={o}>{o}</li>)}
          </ul>
        </>
      )}
    </>
  );
}

export function ConflictBody({ c }: { c: Conflict }) {
  return (
    <>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-head text-[14px]">
        <dt className="opacity-70">Mióta tart</dt>
        <dd className="font-semibold">{c.since}</dd>
        {Object.entries(c.deaths).map(([year, n]) => (
          <div key={year} className="contents">
            <dt className="opacity-70">Halottak {year === "2025" ? "2025-ben" : `${year}-ban`}</dt>
            <dd className="font-semibold">{n}</dd>
          </div>
        ))}
      </dl>
      {c.status.map((s) => (
        <p key={s} className="mt-3 font-text text-[17px] leading-[1.45]">{s}</p>
      ))}
      {c.sides && (
        <ul className="mt-4 space-y-2 border-t border-current/20 pt-3 font-head text-[14px] leading-snug">
          {c.sides.map((s) => (
            <li key={s.name}>
              <span className="font-bold">{s.name}</span>
              {s.support && <span className="block opacity-80">{s.support}</span>}
            </li>
          ))}
        </ul>
      )}
      <ConflictStory c={c} />
      {c.timeline && <h3 className={subhead}>Források</h3>}
      <SourceLinks sources={c.sources} numbered={!!c.timeline} />
      {c.updatedAt && <p className="mt-3 font-head text-[13px] opacity-70">Ellenőrizve: {c.updatedAt}</p>}
    </>
  );
}

/** The interactive Earth: wars as pins, alliances as highlighted countries, and every country's own card. */
export function Globe({ conflicts, alliances }: { conflicts: Conflict[]; alliances: Alliance[] }) {
  const { lang } = useRegion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pinRefs = useRef(new Map<string, HTMLButtonElement>());
  const handle = useRef<GlobeHandle | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "off">("loading");
  const [wars, setWars] = useState(true);
  const [alliance, setAlliance] = useState<string | null>(null);
  const [picked, setPicked] = useState<Selection>(null);
  const [hour, setHour] = useState(0);
  const names = useMemo(() => new Intl.DisplayNames([lang], { type: "region" }), [lang]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    let gone = false;
    const off = () => !gone && setState("off");
    Promise.all([import("./scene"), fetch(asset("/globe/countries.json")).then((r) => (r.ok ? (r.json() as Promise<GlobeData>) : Promise.reject(new Error("borders"))))])
      .then(([{ mountGlobe }, data]) => {
        if (gone) return;
        handle.current = mountGlobe({
          canvas,
          data,
          base: asset("/globe"),
          pins: conflicts,
          still: matchMedia("(prefers-reduced-motion: reduce)").matches,
          onPins: (list) => {
            for (const p of list) {
              const el = pinRefs.current.get(p.id);
              if (!el) continue;
              el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
              el.style.visibility = p.visible ? "visible" : "hidden";
            }
          },
          onCountry: (code) => setPicked(code ? { kind: "country", code } : null),
          onReady: () => !gone && setState("ready"),
        });
      })
      .catch(off); // No WebGL or no connection: the list under the globe has everything.
    return () => {
      gone = true;
      handle.current?.dispose();
      handle.current = null;
    };
  }, [conflicts]);

  // A link to one conflict (/terkep/?haboru=ukrajna, from the globe on the front page).
  useEffect(() => {
    const c = conflicts.find((x) => x.id === new URLSearchParams(location.search).get("haboru"));
    if (state !== "ready" || !c) return;
    const t = window.setTimeout(() => {
      setPicked({ kind: "conflict", id: c.id });
      handle.current?.flyTo(c.lat, c.lng);
    }, 0);
    return () => window.clearTimeout(t);
  }, [state, conflicts]);

  const conflict = picked?.kind === "conflict" ? conflicts.find((c) => c.id === picked.id) : undefined;
  const country = picked?.kind === "country" ? picked.code : undefined;
  const group = alliances.find((a) => a.id === alliance);

  useEffect(() => {
    const list: Fill[] = [];
    if (group) {
      for (const code of group.members) list.push({ code, color: ALLIANCE });
      for (const code of group.partial ?? []) list.push({ code, color: ALLIANCE, hatched: true });
    }
    if (conflict) for (const code of conflict.countries) list.push({ code, color: WAR });
    if (country) list.push({ code: country, color: PICKED });
    handle.current?.setFills(list);
  }, [group, conflict, country, state]);

  const open = (c: Conflict) => {
    setPicked({ kind: "conflict", id: c.id });
    handle.current?.flyTo(c.lat, c.lng);
  };
  const mine = country ? alliances.filter((a) => a.members.includes(country) || a.partial?.includes(country)) : [];
  const warsHere = country ? conflicts.filter((c) => c.countries.includes(country)) : [];

  return (
    <section aria-label="Földgömb" data-globe={state} className="relative overflow-hidden bg-[#05070f] text-[#eef1fa]">
      <div className="relative h-[72svh] min-h-[460px] md:h-[calc(100svh-150px)]">
        <canvas ref={canvasRef} aria-hidden className={`absolute inset-0 h-full w-full cursor-grab touch-none transition-opacity duration-700 active:cursor-grabbing ${state === "ready" ? "opacity-100" : "opacity-0"}`} />
        {state !== "ready" && (
          <p role="status" className="absolute inset-0 grid place-items-center px-8 text-center font-head text-[16px]">
            {state === "loading" ? "Betöltjük a Földet…" : "A 3D-s földgömb ezen az eszközön nem indul el. A háborúk listája lejjebb olvasható."}
          </p>
        )}

        {/* Pins: real buttons, so they work with a keyboard and a screen reader. */}
        <div className={state === "ready" && wars ? "" : "hidden"}>
          {conflicts.map((c) => (
            <button
              key={c.id}
              ref={(el) => void (el ? pinRefs.current.set(c.id, el) : pinRefs.current.delete(c.id))}
              type="button"
              data-pin={c.id}
              aria-label={c.name}
              title={c.name}
              aria-pressed={conflict?.id === c.id}
              onClick={() => open(c)}
              className="group absolute left-0 top-0 grid size-9 place-items-center rounded-full outline-none"
              style={{ visibility: "hidden" }}
            >
              {c.level === "major" && <span aria-hidden className="absolute size-5 rounded-full bg-[#ff5a36]/60 motion-safe:animate-ping" />}
              <span aria-hidden className={`rounded-full border-2 border-white bg-[#ff5a36] shadow group-hover:scale-125 group-focus-visible:ring-4 group-focus-visible:ring-white/70 group-aria-pressed:scale-150 ${c.level === "major" ? "size-4" : "size-2.5"}`} />
            </button>
          ))}
        </div>

        <div role="group" aria-label="Mit mutasson a földgömb?" className="absolute inset-x-0 top-0 flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none]">
          <button type="button" aria-pressed={wars} onClick={() => setWars((v) => !v)} className={`${chip} ${wars ? "border-[#ff5a36] bg-[#ff5a36] text-[#141a2e]" : "border-white/40 bg-black/50"}`}>
            Háborúk
          </button>
          {alliances.map((a) => (
            <button
              key={a.id}
              type="button"
              data-alliance={a.id}
              aria-pressed={alliance === a.id}
              onClick={() => {
                setAlliance((v) => (v === a.id ? null : a.id));
                handle.current?.stopSpin();
              }}
              className={`${chip} ${alliance === a.id ? "border-[#4f9dff] bg-[#4f9dff] text-[#141a2e]" : "border-white/40 bg-black/50"}`}
            >
              {a.name}
            </button>
          ))}
        </div>

        <div className="absolute right-4 top-20 flex flex-col gap-2 md:right-auto md:left-4">
          {([[0.6, "Nagyítás", Plus], [1.6, "Kicsinyítés", Minus]] as const).map(([f, label, Icon]) => (
            <button key={label} type="button" aria-label={label} onClick={() => handle.current?.zoom(f)} className="grid size-11 place-items-center rounded-full border border-white/40 bg-black/50 hover:bg-white hover:text-black">
              <Icon className="h-5 w-5" aria-hidden />
            </button>
          ))}
        </div>

        <label className="absolute bottom-4 left-4 right-4 flex items-center gap-3 rounded-full border border-white/25 bg-black/60 px-4 py-2.5 font-head text-[13px] font-semibold md:right-auto md:w-[380px]">
          <span className="shrink-0">Nappal és éjszaka</span>
          <input
            type="range"
            min={-24}
            max={24}
            step={0.5}
            value={hour}
            aria-valuetext={hour === 0 ? "most" : `${hour > 0 ? "+" : ""}${hour} óra`}
            onChange={(e) => {
              setHour(Number(e.target.value));
              handle.current?.setHour(Number(e.target.value));
            }}
            className="min-w-0 flex-1 accent-white"
          />
          <span className="w-14 shrink-0 text-right tabular-nums">{hour === 0 ? "most" : `${hour > 0 ? "+" : ""}${hour} óra`}</span>
        </label>
      </div>

      {(conflict || country || group) && (
        <aside
          aria-live="polite"
          data-globe-panel
          className="relative border-t border-white/20 bg-[#0b1020] p-5 md:absolute md:bottom-4 md:right-4 md:top-16 md:w-[380px] md:overflow-y-auto md:rounded-2xl md:border md:bg-[#0b1020]/92"
        >
          <button
            type="button"
            aria-label="Bezárás"
            onClick={() => {
              if (picked) setPicked(null);
              else setAlliance(null);
            }}
            className="absolute right-3 top-3 rounded p-2 hover:bg-white/15"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
          {conflict ? (
            <>
              <h2 className="pr-9 font-head text-[23px] font-extrabold leading-tight tracking-[-0.02em]">{conflict.name}</h2>
              <ConflictBody c={conflict} />
            </>
          ) : country ? (
            <>
              <h2 data-keep-text className="pr-9 font-head text-[23px] font-extrabold leading-tight tracking-[-0.02em]">{names.of(country)}</h2>
              <p className="mt-2 font-head text-[14px]">
                {mine.length ? `Szövetségei a gömbön: ${mine.map((a) => a.name).join(", ")}` : "A gömbön jelölt szövetségek egyikének sem tagja."}
              </p>
              {warsHere.length > 0 && (
                <ul className="mt-3 space-y-1.5 font-head text-[14px]">
                  {warsHere.map((c) => (
                    <li key={c.id}>
                      <button type="button" onClick={() => open(c)} className="text-left font-bold underline underline-offset-[3px]">{c.name}</button>
                    </li>
                  ))}
                </ul>
              )}
              {site.has(country) && (
                <div className="mt-5 flex flex-wrap gap-2 font-head text-[14px] font-bold">
                  <Link href={newsPath(country)} className="rounded-full bg-white px-4 py-2 text-[#141a2e]">Hírek</Link>
                  <Link href={peoplePath(country, lang)} className="rounded-full border border-white px-4 py-2">Politikusok</Link>
                </div>
              )}
            </>
          ) : (
            group && (
              <>
                <h2 className="pr-9 font-head text-[23px] font-extrabold leading-tight tracking-[-0.02em]">{group.name}</h2>
                <p className="mt-3 font-text text-[17px] leading-[1.45]">{group.note}</p>
                <p data-keep-text className="mt-3 font-head text-[14px] leading-relaxed">
                  {group.members.map((m) => names.of(m)).sort((a, b) => a!.localeCompare(b!, lang)).join(", ")}
                </p>
                <SourceLinks sources={group.sources} />
              </>
            )
          )}
        </aside>
      )}
    </section>
  );
}
