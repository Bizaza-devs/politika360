"use client";

import { useRouter } from "next/navigation";
import map from "../eu/europe-map.json";
import { newsPath, REGION_COUNTRIES } from "../region/countryList";
import { ZoomFrame } from "./ZoomFrame";

const DOTS = ["MT", "LU", "CY"];

/** All of Europe: a tap on a country opens its news. The list under it does the same for screen readers and tiny countries. */
export function CountryMap() {
  const router = useRouter();
  const byCode = Object.fromEntries(REGION_COUNTRIES.map((c) => [c.code, c]));
  const shapes = map.countries as { code: string; d: string }[];
  const centres = map.centres as Record<string, number[]>;
  const open = (code: string) => router.push(newsPath(code));
  return (
    <figure data-country-map className="mt-8 max-w-[860px]">
      <ZoomFrame>
        <svg viewBox={`0 0 ${map.width} ${map.height}`} role="group" aria-label="Európa térképe. Válassz egy országot." className="block h-auto w-full">
          {shapes.filter((s) => !byCode[s.code]).map((s) => (
            <path key={s.code + s.d.length} d={s.d} className="fill-land stroke-paper [stroke-width:0.8]" aria-hidden />
          ))}
          {shapes.filter((s) => byCode[s.code]).map((s) => (
            <path
              key={s.code}
              d={s.d}
              role="link"
              tabIndex={0}
              aria-label={byCode[s.code].name}
              data-map-country={s.code}
              onClick={() => open(s.code)}
              onKeyDown={(e) => e.key === "Enter" && open(s.code)}
              className="cursor-pointer fill-paper stroke-ink outline-none [stroke-linejoin:round] [stroke-width:0.9] hover:fill-marker focus-visible:fill-marker focus-visible:[stroke-width:3]"
            />
          ))}
          {DOTS.map((d) => (
            <circle key={d} cx={centres[d][0]} cy={centres[d][1]} r={11} aria-hidden onClick={() => open(d)} className="cursor-pointer fill-paper stroke-ink [stroke-width:1.5] hover:fill-marker" />
          ))}
        </svg>
      </ZoomFrame>
      <figcaption className="mt-2 font-head text-[13px] text-ink-soft">Koppints egy országra a híreiért. A kis országokhoz nagyíts rá.</figcaption>
    </figure>
  );
}
