"use client";

import { useMemo, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Globe, X } from "lucide-react";
import { LANGUAGES, setRegion } from "@/lib/region";
import { useRegion } from "@/lib/useRegion";
import { DemoNote } from "./DemoNote";
import { newsPath, peoplePath, REGION_COUNTRIES } from "./countryList";

/** Header button that opens the country and the language, two separate choices. */
export function RegionPicker() {
  const region = useRegion();
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const path = usePathname();
  // Country names in the reader's own language, in that language's order.
  const countries = useMemo(() => {
    if (region.lang === "hu") return REGION_COUNTRIES;
    const names = new Intl.DisplayNames([region.lang], { type: "region" });
    return REGION_COUNTRIES.map((c) => ({ ...c, name: names.of(c.code) ?? c.name })).sort((a, b) => a.name.localeCompare(b.name, region.lang));
  }, [region.lang]);
  const selectCls = "mt-1.5 block w-full cursor-pointer rounded-xl border border-line bg-surface px-3 py-2.5 font-head text-[16px] font-semibold";

  return (
    <>
      <button
        type="button"
        data-region-button
        aria-label="Ország és nyelv"
        title="Ország és nyelv"
        onClick={() => ref.current?.showModal()}
        className="flex items-center gap-1 rounded-full p-1.5 font-head sm:p-2 text-[13px] font-bold hover:bg-mist"
      >
        <Globe className="h-5 w-5" aria-hidden />
        <span data-keep-text>{region.country}</span>
      </button>
      <dialog
        ref={ref}
        aria-labelledby="regio-cim"
        onClick={(e) => e.target === ref.current && ref.current?.close()}
        className="m-auto w-[min(92vw,400px)] rounded-2xl border border-line bg-paper p-0 text-ink backdrop:bg-black/40"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id="regio-cim" className="font-head text-[22px] font-extrabold tracking-[-0.02em]">Ország és nyelv</h2>
            <button type="button" aria-label="Bezárás" onClick={() => ref.current?.close()} className="-mr-2 -mt-1 rounded p-2 hover:bg-mist">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <label className="mt-4 block font-head text-[14px] font-bold">
            Melyik ország hírei?
            <select
              data-region-country
              data-keep-text
              value={region.country}
              onChange={(e) => {
                setRegion({ ...region, country: e.target.value });
                ref.current?.close();
                // On a politicians' page the other country's politicians come up, everywhere else its news.
                router.push(path.includes("/politikusok/") ? peoplePath(e.target.value, region.lang) : newsPath(e.target.value));
              }}
              className={selectCls}
            >
              {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </label>
          <label className="mt-4 block font-head text-[14px] font-bold">
            Milyen nyelven?
            <select data-region-lang data-keep-text value={region.lang} onChange={(e) => setRegion({ ...region, lang: e.target.value })} className={selectCls}>
              {Object.entries(LANGUAGES).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
            </select>
          </label>
          <DemoNote className="mt-5 rounded-xl bg-mist p-3" />
          <p className="mt-4 font-head text-[13px] leading-snug text-ink-soft">
            Elsőre a készüléked időzónája alapján választunk. A választásod csak ebben a böngészőben marad meg.
          </p>
        </div>
      </dialog>
    </>
  );
}
