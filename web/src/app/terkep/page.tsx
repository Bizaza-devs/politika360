import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ConflictBody, Globe, type Alliance, type Conflict } from "@/components/globe/Globe";
import { huDate } from "@/lib/people";
import { MapTabs } from "@/components/map/MapTabs";
import data from "@/content/conflicts.json";

export const metadata: Metadata = {
  title: "Térkép: háborúk és szövetségek – Politika360",
  description: "A világ mostani háborúi, a felek, a támogatóik és a katonai szövetségek egy forgatható földgömbön, forrásokkal.",
};

export default function GlobePage() {
  const conflicts = (data.conflicts as unknown as Conflict[]).map((c) => (c.updatedAt ? { ...c, updatedAt: huDate(c.updatedAt) } : c));
  const levels = [["major", "Nagy háborúk"], ["minor", "További fegyveres konfliktusok"]] as const;
  return (
    <>
      <Header hero />
      <main className="flex-1">
        <div className="night">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 pb-4 pt-3">
            <h1 className="font-head text-[26px] font-extrabold tracking-[-0.03em] sm:text-[34px]">Háborúk és szövetségek</h1>
            <MapTabs current="world" />
          </div>
        </div>
        <Globe conflicts={conflicts} alliances={data.alliances as Alliance[]} />
        <div className="mx-auto max-w-[1240px] px-5 pb-20 pt-10">
          <p className="max-w-[68ch] font-text text-[19px] leading-[1.5]">{data.criterion}</p>
          <p className="mt-3 max-w-[76ch] font-head text-[13px] leading-snug text-ink-soft">
            Az adatok nem élőben frissülnek, ellenőrizve: {huDate(data.verifiedAt)}; ahol frissebb, ott külön jelezzük. A halottak száma becslés, a források eltérhetnek. A tűk
            egy-egy konfliktus fő helyszínét jelzik, a frontvonalat nem. Határok: Natural Earth; a Krímet az ENSZ Közgyűlésének álláspontja szerint
            Ukrajna részeként mutatjuk, Oroszország 2014 óta megszállva tartja. Műholdképek: NASA.
          </p>
          {conflicts.some((c) => c.featured) && (
            <section className="mt-12">
              <h2 className="border-b border-line pb-2 font-head text-[24px] font-extrabold tracking-[-0.02em]">Most történik</h2>
              <div className="mt-5">
                {conflicts.filter((c) => c.featured).map((c) => (
                  <details key={c.id} open data-conflict={c.id} className="card mb-4 max-w-[820px] px-5 py-4">
                    <summary className="cursor-pointer font-head text-[22px] font-extrabold tracking-[-0.02em]">{c.name}</summary>
                    <ConflictBody c={c} />
                  </details>
                ))}
              </div>
            </section>
          )}
          {levels.map(([level, title]) => (
            <section key={level} className="mt-12">
              <h2 className="border-b border-line pb-2 font-head text-[24px] font-extrabold tracking-[-0.02em]">{title}</h2>
              <div className="mt-5 grid gap-x-5 lg:grid-cols-2">
                {conflicts.filter((c) => c.level === level && !c.featured).map((c) => (
                  <details key={c.id} data-conflict={c.id} className="card mb-4 self-start px-5 py-4">
                    <summary className="cursor-pointer font-head text-[18px] font-bold">{c.name}</summary>
                    <ConflictBody c={c} />
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
}
