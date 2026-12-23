"use client";

import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";

/** Jumps to a country's news page. `current` is the slug of the page it is shown on. */
export function CountryPicker({ countries, current = "", className = "" }: { countries: { name: string; slug: string }[]; current?: string; className?: string }) {
  const router = useRouter();
  return (
    <label className={`relative inline-flex shrink-0 items-center ${className}`}>
      <span className="sr-only">Válassz országot</span>
      <select
        value={current}
        data-country-picker
        onChange={(e) => e.target.value && router.push(`/orszagok/${e.target.value}/`)}
        className="cursor-pointer appearance-none rounded-full border-2 border-ink bg-paper py-1.5 pl-4 pr-9 font-head text-[14px] font-bold hover:bg-marker"
      >
        {!current && <option value="">Hírek egy országból</option>}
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
