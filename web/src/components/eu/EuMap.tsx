"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, X } from "lucide-react";
import map from "./europe-map.json";
import { Joey } from "../Joey";
import { countryPath } from "@/lib/countrySlug";

export type EuCountry = {
  code: string;
  name: string;
  capital: string;
  euMemberSince: number;
  system: string;
  headOfState: { title: string; name: string };
  headOfGovernment: { title: string; name: string };
  parliament: string;
  currency: string;
  epSeats: number;
  source: string;
};

type Props = { countries: EuCountry[]; verifiedAt: string };

const dayFmt = new Intl.DateTimeFormat("hu-HU", { year: "numeric", month: "long", day: "numeric", timeZone: "Europe/Budapest" });
const cap = (s: string) => s.charAt(0).toLocaleUpperCase("hu") + s.slice(1);
// Countries too small to click on the map get a round marker on top (the list works for every country).
const DOTS = new Set(["MT", "LU", "CY"]);

/**
 * The 27 member states: a clickable, keyboard-usable inline SVG map (wide screens) or a list of buttons
 * (phones), and a panel with the selected country's data, its source and the date it was checked.
 * The selection is kept in the URL hash (#HU), so a country can be linked.
 */
export function EuMap({ countries, verifiedAt }: Props) {
  const [code, setCode] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const byCode = Object.fromEntries(countries.map((c) => [c.code, c]));
  const sorted = [...countries].sort((a, b) => a.name.localeCompare(b.name, "hu"));
  const selected = code ? byCode[code] : null;

  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.slice(1).toUpperCase();
      setCode(countries.some((c) => c.code === h) ? h : null);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [countries]);

  const select = (c: string | null, focusPanel = false) => {
    setCode(c);
    history.replaceState(null, "", c ? `#${c}` : window.location.pathname);
    // On phones the panel sits above the list: bring it into view.
    if (c && (focusPanel || window.matchMedia("(max-width: 767px)").matches)) {
      requestAnimationFrame(() => {
        panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        if (focusPanel) panelRef.current?.focus({ preventScroll: true });
      });
    }
  };

  const onKey = (c: string) => (e: KeyboardEvent<SVGElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      select(c);
    }
  };

  const shapes = map.countries as { code: string; member: boolean; d: string }[];
  const centres = map.centres as Record<string, number[]>;
  // Tab order on the map: alphabetical, like the list.
  const memberShapes = sorted.map((c) => shapes.find((s) => s.member && s.code === c.code)).filter((s): s is (typeof shapes)[number] => !!s);

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_340px] lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0">
        {/* Wide screens: the map. */}
        <figure className="hidden md:block">
          <svg
            viewBox={`0 0 ${map.width} ${map.height}`}
            role="group"
            aria-label="Az Európai Unió 27 tagállama. Válassz egy országot."
            className="h-auto w-full rounded-2xl border-[1.5px] border-ink bg-[#f6f8fb]"
          >
            {shapes
              .filter((s) => !s.member)
              .map((s) => (
                <path key={`n-${s.code}-${s.d.length}`} d={s.d} className="fill-[#dfe3ea] stroke-white [stroke-width:0.8]" aria-hidden />
              ))}
            {memberShapes.map((s) => {
              const c = byCode[s.code];
              return (
                <path
                  key={s.code}
                  d={s.d}
                  role="button"
                  tabIndex={0}
                  aria-label={c.name}
                  aria-pressed={code === s.code}
                  data-country={s.code}
                  className="cursor-pointer fill-paper stroke-ink outline-none [stroke-linejoin:round] [stroke-width:0.9] hover:fill-mist focus-visible:[stroke-width:3] aria-pressed:fill-marker"
                  onClick={() => select(s.code)}
                  onKeyDown={onKey(s.code)}
                >
                  <title>{c.name}</title>
                </path>
              );
            })}
            {[...DOTS].map((d) => (
              <circle
                key={d}
                cx={centres[d][0]}
                cy={centres[d][1]}
                r={9}
                className={`cursor-pointer stroke-ink [stroke-width:1.5] ${code === d ? "fill-marker" : "fill-paper hover:fill-mist"}`}
                onClick={() => select(d)}
                aria-hidden
              />
            ))}
          </svg>
          <figcaption className="mt-2 font-head text-[12px] text-ink-soft">
            Térkép: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">Natural Earth</a> (közkincs),
            egyszerűsítve. A kis országokat (Málta, Luxemburg, Ciprus) kör is jelöli. A sárga a kiválasztott ország.
          </figcaption>
        </figure>

        {/* Every screen: the list (on phones it replaces the map). */}
        <nav aria-label="Tagállamok listája" className="md:mt-8">
          <h2 className="font-head text-[13px] font-bold uppercase tracking-[0.1em] md:sr-only">A 27 tagállam</h2>
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:mt-0 md:hidden">
            {sorted.map((c) => (
              <li key={c.code}>
                <button
                  type="button"
                  aria-pressed={code === c.code}
                  data-country-button={c.code}
                  onClick={() => select(c.code, false)}
                  className={`flex w-full items-center gap-2 rounded-lg border-[1.5px] px-3 py-2.5 text-left font-head text-[15px] font-semibold ${
                    code === c.code ? "border-ink bg-marker" : "border-ink/25 hover:border-ink hover:bg-mist"
                  }`}
                >
                  <span className="w-7 shrink-0 font-bold tabular-nums text-ink-soft">{c.code}</span>
                  {c.name}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div ref={panelRef} tabIndex={-1} className="scroll-mt-4 outline-none md:order-none max-md:order-first">
        <aside
          aria-label="A kiválasztott ország"
          aria-live="polite"
          data-country-panel={selected?.code ?? ""}
          className="note-paper rounded-2xl md:sticky md:top-6"
        >
          {selected ? (
            <article className="px-6 py-6">
              <div className="flex items-start justify-between gap-4">
                <h2 className="font-head text-[26px] font-extrabold leading-tight tracking-[-0.02em]">
                  <span className="marker-static">{selected.name}</span>
                </h2>
                <button type="button" onClick={() => select(null)} aria-label="Ország bezárása" className="-mr-2 -mt-1 rounded p-2 text-ink-soft hover:text-ink">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="mt-1 font-head text-[14px] text-ink-soft">
                Uniós tag {selected.euMemberSince} óta{selected.euMemberSince === 1958 ? " (alapító)" : ""}
              </p>
              <Link
                href={countryPath(selected.name)}
                data-country-news
                className="mt-4 inline-flex items-center rounded-full bg-ink px-4 py-2 font-head text-[14px] font-bold text-paper hover:bg-ink/85"
              >
                Friss hírek innen: {selected.name}
              </Link>
              <dl className="mt-4 divide-y divide-ink/10 border-y border-ink/10 font-head text-[14px]">
                {[
                  ["Főváros", selected.capital],
                  ["Államforma", cap(selected.system)],
                  [cap(selected.headOfState.title), selected.headOfState.name],
                  [cap(selected.headOfGovernment.title), selected.headOfGovernment.name],
                  ["Parlament", selected.parliament],
                  ["Pénznem", selected.currency],
                  ["EP-képviselők", `${selected.epSeats} fő`],
                ].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[118px_minmax(0,1fr)] gap-3 py-2">
                    <dt className="text-ink-soft">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 font-head text-[13px] leading-snug">
                <a href={selected.source} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-bold underline underline-offset-[3px] hover:bg-marker">
                  Forrás: az EU hivatalos országoldala <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </a>
                <span className="mt-1 block text-ink-soft" data-verified>
                  ellenőrizve: {verifiedAt}
                </span>
              </p>
              <p className="mt-4 border-t border-ink/15 pt-3 font-head text-[13px] text-ink-soft">
                Mit csinálnak az EP-képviselők?{" "}
                <Link href="/alapok/europai-parlament/" className="font-semibold text-ink underline underline-offset-2">
                  Alapok: Európai Parlament
                </Link>
              </p>
            </article>
          ) : (
            <div className="flex items-start gap-3 px-6 py-7">
              <Joey state="curious" size={64} settleAfterMs={4000} />
              <div>
                <p className="font-head text-[16px] font-bold">Válassz egy országot.</p>
                <p className="mt-1.5 font-text text-[16px] leading-relaxed text-ink-soft">
                  <span className="hidden md:inline">Kattints a térképen egy tagállamra, vagy lépj rá a Tab billentyűvel, és nyomj Entert.</span>
                  <span className="md:hidden">Koppints lent egy tagállamra.</span> Megmutatom, ki vezeti, milyen a parlamentje,
                  és hány EP-képviselőt választ.
                </p>
                <p className="mt-3 font-head text-[12.5px] text-ink-soft">Az adatok ellenőrzésének napja: {dayFmt.format(new Date(`${verifiedAt}T12:00:00Z`))}.</p>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
