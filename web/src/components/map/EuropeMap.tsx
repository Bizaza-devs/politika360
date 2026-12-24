"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { useRegion } from "@/lib/useRegion";
import { newsPath, peoplePath } from "../region/countryList";
import { Joey } from "../Joey";
import { MAP, SHAPES } from "./shapes";
import { ZoomFrame } from "./ZoomFrame";

export type EuFacts = { capital: string; since: number; system: string; parliament: string; currency: string; seats: number; source: string };
export type MapCountry = {
  code: string;
  name: string;
  leaders: { title: string; name: string }[];
  politicians: number;
  headlines: string[];
  eu?: EuFacts;
};

const DOTS = ["MT", "LU", "CY"]; // too small to hit: they get a round marker as well
/** Where a name reads best when the middle of the outline is not it. */
const NAME_AT: Record<string, [number, number]> = { NO: [476, 250], RU: [860, 250], TR: [850, 790], GB: [330, 440], UA: [790, 560] };
const cap = (s: string) => s.charAt(0).toLocaleUpperCase("hu") + s.slice(1);

/**
 * The one flat map of the site: 42 countries by name, enlarged with buttons on every screen. Choosing one shows who
 * leads it, what its press writes about, and for EU members the Union's own facts. The choice is in the address (#HU).
 */
export function EuropeMap({ countries, verifiedAt }: { countries: MapCountry[]; verifiedAt: string }) {
  const { lang } = useRegion();
  const [code, setCode] = useState<string | null>(null);
  const [onlyEu, setOnlyEu] = useState(false);
  const [px, setPx] = useState(860); // width of the drawn map on screen, for the size of the names
  const svgRef = useRef<SVGSVGElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const byCode = Object.fromEntries(countries.map((c) => [c.code, c]));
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
  useEffect(() => {
    const el = svgRef.current!;
    const ro = new ResizeObserver(() => setPx(el.clientWidth || 860));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const select = (c: string | null) => {
    setCode(c);
    history.replaceState(null, "", c ? `#${c}` : window.location.pathname);
    if (c && window.matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };
  const onKey = (c: string) => (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    select(c);
  };
  const unit = MAP.width / px; // one screen pixel in map units
  const shown = countries.filter((c) => !onlyEu || c.eu);
  // Names where they fit at this size, otherwise the code, otherwise nothing: large countries first, none on another.
  const size = 12.5 * unit;
  const taken: { x: number; y: number; w: number }[] = [];
  const labels = shown
    .filter((c) => !DOTS.includes(c.code))
    .map((c) => ({ c, main: SHAPES.find((s) => s.code === c.code)!.main }))
    .sort((a, b) => b.main.w * b.main.h - a.main.w * a.main.h)
    .flatMap(({ c, main }) => {
      const [x, y] = NAME_AT[c.code] ?? MAP.centres[c.code] ?? [main.x + main.w / 2, main.y + main.h / 2];
      for (const text of [c.name, c.code]) {
        const w = text.length * size * 0.58;
        const fits = text === c.code ? main.w > size * 1.4 && main.h > size * 0.9 : main.w > w * 0.92;
        if (!fits || taken.some((t) => Math.abs(t.x - x) < (t.w + w) / 2 + size * 0.2 && Math.abs(t.y - y) < size * 1.05)) continue;
        taken.push({ x, y, w });
        return [{ code: c.code, text, x, y }];
      }
      return [];
    });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0">
        <div role="group" aria-label="Mely országok?" className="mb-3 flex gap-2 font-head text-[14px] font-bold">
          {[[false, `Mind a ${countries.length} ország`], [true, "Az EU 27 tagállama"]].map(([eu, label]) => (
            <button
              key={String(eu)}
              type="button"
              aria-pressed={onlyEu === eu}
              onClick={() => setOnlyEu(eu as boolean)}
              className="rounded-full border border-line bg-surface px-4 py-2 text-ink-soft hover:text-ink aria-pressed:border-sky aria-pressed:bg-sky aria-pressed:text-[#0b1122]"
            >
              {label}
            </button>
          ))}
        </div>
        <figure>
          <ZoomFrame>
            <svg ref={svgRef} viewBox={`0 0 ${MAP.width} ${MAP.height}`} role="group" aria-label="Európa térképe. Válassz egy országot." className="block h-auto w-full">
              <defs>
                <radialGradient id="tenger" cx="48%" cy="52%" r="70%">
                  <stop offset="0" stopColor="#15305f" />
                  <stop offset="1" stopColor="#0a1430" />
                </radialGradient>
                <linearGradient id="kelet">
                  <stop offset="0" stopColor="#0a1430" stopOpacity="0" />
                  <stop offset="1" stopColor="#0a1430" />
                </linearGradient>
              </defs>
              <rect width={MAP.width} height={MAP.height} fill="url(#tenger)" />
              {SHAPES.filter((s) => !byCode[s.code]).map((s) => (
                <path key={s.code + s.d.length} d={s.d} fill="#101b3a" aria-hidden />
              ))}
              {countries.map((c) => {
                const s = SHAPES.find((x) => x.code === c.code)!;
                const off = onlyEu && !c.eu;
                return (
                  <path
                    key={c.code}
                    d={s.d}
                    role="button"
                    tabIndex={off ? -1 : 0}
                    aria-label={c.name}
                    aria-pressed={code === c.code}
                    data-country={c.code}
                    onClick={() => select(c.code)}
                    onKeyDown={onKey(c.code)}
                    className={`cursor-pointer stroke-[#0a1430] outline-none transition-[fill] duration-150 [stroke-linejoin:round] [stroke-width:1.1] hover:fill-[#6ea4f2] focus-visible:fill-[#6ea4f2] focus-visible:stroke-white aria-pressed:fill-[#dcebff] ${off ? "fill-[#1a2750]" : "fill-[#36548f]"}`}
                  />
                );
              })}
              {DOTS.map((d) => (
                <circle key={d} cx={MAP.centres[d][0]} cy={MAP.centres[d][1]} r={7 * unit} aria-hidden onClick={() => select(d)} className={`cursor-pointer stroke-[#0a1430] ${code === d ? "fill-[#dcebff]" : "fill-[#6ea4f2]"}`} />
              ))}
              {/* The drawn map ends in the east: it fades out instead of a cut edge. */}
              <rect x={MAP.width * 0.78} width={MAP.width * 0.22} height={MAP.height} fill="url(#kelet)" className="pointer-events-none" aria-hidden />
              {labels.map((l) => (
                <text key={l.code} x={l.x} y={l.y} fontSize={size} textAnchor="middle" dominantBaseline="middle" aria-hidden className={`pointer-events-none font-head font-bold ${code === l.code ? "fill-[#0b1530]" : "fill-white"}`}>
                  {l.text}
                </text>
              ))}
            </svg>
          </ZoomFrame>
          <figcaption className="mt-2 font-head text-[12.5px] text-ink-soft">
            Határok: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">Natural Earth</a>, egyszerűsítve. A legkisebb országokat kör jelöli.
          </figcaption>
        </figure>
      </div>

      <div ref={panelRef} className="scroll-mt-4 max-lg:order-last">
        <aside aria-label="A kiválasztott ország" aria-live="polite" data-country-panel={selected?.code ?? ""} className="card lg:sticky lg:top-6">
          {selected ? (
            <article className="p-6">
              <div className="flex items-start justify-between gap-4">
                <h2 className="font-head text-[28px] font-extrabold leading-tight tracking-[-0.03em]">{selected.name}</h2>
                <button type="button" onClick={() => select(null)} aria-label="Ország bezárása" className="-mr-2 -mt-1 rounded p-2 text-ink-soft hover:text-ink">
                  <X className="h-5 w-5" aria-hidden />
                </button>
              </div>
              {selected.eu && (
                <p className="mt-1 font-head text-[14px] text-ink-soft">
                  Uniós tag {selected.eu.since} óta{selected.eu.since === 1958 ? " (alapító)" : ""}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2 font-head text-[14px]">
                <Link href={newsPath(selected.code)} data-country-news className="btn !border-transparent !bg-sky !text-[#0b1122]">Hírek</Link>
                <Link href={peoplePath(selected.code, lang)} className="btn"><span>Politikusok</span> {selected.politicians}</Link>
              </div>
              {selected.headlines.length > 0 && (
                <ul className="mt-5 space-y-2 border-t border-line pt-4 font-text text-[17px] leading-snug">
                  {selected.headlines.map((h) => <li key={h}>{h}</li>)}
                </ul>
              )}
              <dl className="mt-5 divide-y divide-line border-y border-line font-head text-[14px]">
                {[
                  ...selected.leaders.map((l) => [cap(l.title), l.name]),
                  ...(selected.eu
                    ? [["Főváros", selected.eu.capital], ["Államforma", cap(selected.eu.system)], ["Parlament", selected.eu.parliament], ["Pénznem", selected.eu.currency], ["EP-képviselők", `${selected.eu.seats} fő`]]
                    : []),
                ].map(([k, v]) => (
                  <div key={k + v} className="grid grid-cols-[118px_minmax(0,1fr)] gap-3 py-2">
                    <dt className="text-ink-soft">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              {selected.eu && (
                <p className="mt-3 font-head text-[13px] leading-snug">
                  <a href={selected.eu.source} target="_blank" rel="noopener" className="font-bold underline underline-offset-[3px] hover:text-sky">
                    Forrás: az EU hivatalos országoldala <ArrowUpRight className="inline h-3.5 w-3.5" aria-hidden />
                  </a>
                  <span className="mt-1 block text-ink-soft" data-verified>ellenőrizve: {verifiedAt}</span>
                </p>
              )}
            </article>
          ) : (
            <div className="flex items-start gap-4 p-6">
              <Joey state="curious" size={64} settleAfterMs={4000} className="joey-disc shrink-0 rounded-full" />
              <div>
                <p className="font-head text-[17px] font-bold">Válassz egy országot.</p>
                <p className="mt-1.5 font-text text-[17px] leading-snug text-ink-soft">Megmutatom, ki vezeti, miről ír most a sajtója, és az EU-tagokról azt is, milyen a parlamentjük.</p>
              </div>
            </div>
          )}
        </aside>
      </div>

      <nav aria-label="Országok listája" className="lg:col-span-2">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {shown.map((c) => (
            <li key={c.code}>
              <button
                type="button"
                aria-pressed={code === c.code}
                data-country-button={c.code}
                onClick={() => select(c.code)}
                className="w-full truncate rounded-xl border border-line bg-surface px-3 py-2.5 text-left font-head text-[14px] font-semibold hover:border-sky aria-pressed:border-sky aria-pressed:bg-sky aria-pressed:text-[#0b1122]"
              >
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
