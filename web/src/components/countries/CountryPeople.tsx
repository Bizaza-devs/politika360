"use client";

import Link from "next/link";
import { useState } from "react";
import type { EuropePerson } from "@/lib/europePeople";
import { useRegion } from "@/lib/useRegion";

const SECTIONS: { title: string; offices: EuropePerson["office"][] }[] = [
  { title: "Vezető politikusok", offices: ["lead"] },
  { title: "Állam- és kormányfő, külügyminiszter", offices: ["hos", "hog", "fm"] },
  { title: "A parlament elnökei", offices: ["speaker"] },
  { title: "Képviselők az Európai Parlamentben", offices: ["mep"] },
];
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ł/g, "l").replace(/ø/g, "o").replace(/đ/g, "d");

const GENERIC: Partial<Record<EuropePerson["office"], string>> = { hos: "köztársasági elnök", hog: "miniszterelnök", fm: "külügyminiszter", speaker: "házelnök" };
/** Titles outside Hungarian: the general name of the office. None where that would be untrue (acting, one of several). */
const foreignTitle = (p: EuropePerson) => (p.office === "lead" ? p.title : /megbízott|ügyvezető|tag|nagyherceg/.test(p.title) ? "" : p.title === "király" ? p.title : (GENERIC[p.office] ?? ""));
/** Names outside Hungarian: as the English Wikipedia writes them, not in Hungarian transcription. */
function foreignName(p: EuropePerson) {
  const wiki = p.office === "mep" ? undefined : p.sources.find((s) => s.url.includes("en.wikipedia.org/wiki/") && !s.url.includes("List_of"));
  return wiki ? decodeURIComponent(wiki.url.split("/wiki/")[1]).replace(/_/g, " ").replace(/ \(.*\)$/, "") : p.name;
}

/** A country's politicians by office, searchable, every one with the sources of the entry. */
export function CountryPeople({ people }: { people: EuropePerson[] }) {
  const [q, setQ] = useState("");
  const hungarian = useRegion().lang === "hu";
  const nameOf = hungarian ? (p: EuropePerson) => p.name : foreignName;
  const titleOf = hungarian ? (p: EuropePerson) => p.title : foreignTitle;
  const needle = fold(q.trim());
  const shown = needle ? people.filter((p) => fold(`${nameOf(p)} ${p.name} ${p.title} ${p.party ?? ""} ${p.group ?? ""}`).includes(needle)) : people;
  return (
    <div data-country-people>
      {people.length > 8 && (
        <label className="block max-w-[460px] font-head text-[14px] font-bold">
          Keresés név vagy párt szerint
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="mt-2 block w-full rounded-xl border-2 border-ink bg-paper px-4 py-2.5 text-[16px] font-normal"
          />
        </label>
      )}
      {shown.length === 0 && <p className="mt-6 font-text text-[18px]">Nincs találat.</p>}
      {SECTIONS.map(({ title, offices }) => {
        const list = shown.filter((p) => offices.includes(p.office));
        if (!list.length) return null;
        return (
          <section key={title} className="mt-10">
            <h2 className="border-b-2 border-ink pb-2 font-head text-[22px] font-extrabold tracking-[-0.02em]">{title}</h2>
            <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((p) => (
                <li key={p.office + p.name + (p.sources[0]?.url ?? "")} data-politician={p.office} className="border-b border-ink/15 py-4 font-head">
                  {p.slug ? (
                    <Link href={`/politikusok/${p.slug}/`} data-keep-text className="text-[18px] font-bold leading-tight underline underline-offset-[3px] hover:bg-marker">
                      {nameOf(p)}
                    </Link>
                  ) : (
                    <span data-keep-text className="text-[18px] font-bold leading-tight">{nameOf(p)}</span>
                  )}
                  {p.office !== "mep" && <span className="mt-0.5 block text-[14px] leading-snug">{titleOf(p)}</span>}
                  {p.group && <span className="mt-0.5 block text-[14px] leading-snug">{p.group}</span>}
                  {p.party && <span data-keep-text className="block text-[13px] leading-snug text-ink-soft">{p.party}</span>}
                  <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-ink-soft">
                    {p.sources.map((s) => (
                      <a key={s.url} href={s.url} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">{s.publisher}</a>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
