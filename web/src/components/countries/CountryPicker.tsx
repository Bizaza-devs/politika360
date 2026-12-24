"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";

/** Jumps to a country's news page, or with `people` to its politicians. `current` is the slug of the page it is shown on. */
export function CountryPicker({ countries, current = "", className = "", people = false }: { countries: { name: string; slug: string }[]; current?: string; className?: string; people?: boolean }) {
  const router = useRouter();
  const ref = useRef<HTMLSelectElement>(null);
  const tail = people ? "politikusok/" : "";
  // A choice made before the page's script was ready (slow phones) would be lost: act on it now.
  useEffect(() => {
    const early = ref.current?.value;
    if (early && early !== current) router.push(`/orszagok/${early}/${tail}`);
  }, [current, router, tail]);
  return (
    <label className={`relative inline-flex shrink-0 items-center ${className}`}>
      <span className="sr-only">Válassz országot</span>
      <select
        ref={ref}
        defaultValue={current}
        key={current}
        data-country-picker
        onChange={(e) => e.target.value && router.push(`/orszagok/${e.target.value}/${tail}`)}
        className="cursor-pointer appearance-none rounded-full border-2 border-ink bg-paper py-1.5 pl-4 pr-9 font-head text-[14px] font-bold hover:bg-marker"
      >
        {!current && <option value="">{people ? "Másik ország politikusai" : "Hírek egy országból"}</option>}
        {countries.map((c) => (
          <option key={c.slug} value={c.slug}>
            {c.name}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4" aria-hidden />
    </label>
  );
}
