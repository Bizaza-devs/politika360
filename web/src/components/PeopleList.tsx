"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export type PersonCard = {
  slug: string;
  name: string;
  role: string;
  group: string;
  photo?: string;
  periods: number;
  stories: number;
};

const fold = (s: string) =>
  s
    .toLocaleLowerCase("hu")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

/** Searchable list of the politicians, grouped by office (never by "side"), alphabetical within a group (former office holders by date). */
export function PeopleList({ people, groups }: { people: PersonCard[]; groups: string[] }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const needle = fold(q.trim());
    return needle ? people.filter((p) => fold(`${p.name} ${p.role}`).includes(needle)) : people;
  }, [people, q]);

  return (
    <div className="mt-8">
      <label htmlFor="politikus-kereso" className="font-head text-[14px] font-bold">
        Keresés név vagy tisztség szerint
      </label>
      <input
        id="politikus-kereso"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="pl. Vitézy, miniszter, frakcióvezető"
        className="mt-2 block w-full max-w-[460px] rounded-xl border-2 border-ink bg-paper px-4 py-2.5 font-head text-[16px] placeholder:text-ink-soft/70"
      />
      <p className="mt-2 font-head text-[13px] text-ink-soft" aria-live="polite">
        {q ? `${shown.length} találat` : `${people.length} politikus`}
      </p>
      {shown.length === 0 && <p className="mt-6 font-text text-[18px]">Nincs ilyen nevű vagy tisztségű politikus a listán.</p>}
      {groups.map((g) => {
        // Former prime ministers stay in the order they held office (the order of the index file).
        const list = shown.filter((p) => p.group === g);
        if (!g.startsWith("Korábbi")) list.sort((a, b) => a.name.localeCompare(b.name, "hu"));
        if (!list.length) return null;
        return (
          <section key={g} aria-labelledby={`csoport-${fold(g).replace(/\W+/g, "-")}`} className="mt-10">
            <h2 id={`csoport-${fold(g).replace(/\W+/g, "-")}`} className="border-b-2 border-ink pb-2 font-head text-[22px] font-extrabold tracking-[-0.02em]">
              {g}
            </h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/politikusok/${p.slug}/`}
                    data-person={p.slug}
                    className="group flex items-center gap-4 rounded-xl border-[1.5px] border-ink/20 p-3 transition-colors hover:border-ink hover:bg-note"
                  >
                    {p.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.photo} alt="" width={56} height={56} loading="lazy" className="size-14 shrink-0 rounded-full border-2 border-ink object-cover object-top" />
                    ) : (
                      <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full border-2 border-ink bg-mist font-head text-[18px] font-extrabold">
                        {p.name
                          .split(" ")
                          .map((w) => w[0])
                          .slice(0, 2)
                          .join("")}
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block font-head text-[17px] font-bold leading-tight group-hover:underline">{p.name}</span>
                      <span className="mt-0.5 block font-head text-[13.5px] leading-snug text-ink-soft">{p.role}</span>
                      {(p.periods > 0 || p.stories > 0) && (
                        <span className="mt-1 block font-head text-[12px] text-ink-soft">
                          {[p.periods ? `${p.periods} életszakasz` : "", p.stories ? `${p.stories} cikk` : ""].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
