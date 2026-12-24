import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ConflictBody, Globe, type Alliance, type Conflict } from "@/components/globe/Globe";
import { huDate } from "@/lib/people";
import data from "@/content/conflicts.json";

export const metadata: Metadata = {
  title: "Földgömb: háborúk és szövetségek – Politika360",
  description: "A világ mostani háborúi, a felek, a támogatóik és a katonai szövetségek egy forgatható földgömbön, forrásokkal.",
};

export default function GlobePage() {
  const conflicts = data.conflicts as unknown as Conflict[];
  const levels = [["major", "Nagy háborúk"], ["minor", "További fegyveres konfliktusok"]] as const;
  return (
    <>
      <Header />
      <main className="flex-1">
        <h1 className="sr-only">Földgömb: háborúk és szövetségek</h1>
        <Globe conflicts={conflicts} alliances={data.alliances as Alliance[]} />
        <div className="mx-auto max-w-[1240px] px-5 pb-20 pt-10">
          <p className="max-w-[68ch] font-text text-[19px] leading-[1.5]">{data.criterion}</p>
          <p className="mt-3 max-w-[76ch] font-head text-[13px] leading-snug text-ink-soft">
            Az adatok nem élőben frissülnek, ellenőrizve: {huDate(data.verifiedAt)}. A halottak száma becslés, a források eltérhetnek. A tűk
            egy-egy konfliktus fő helyszínét jelzik, a frontvonalat nem. Határok: Natural Earth; a Krímet az ENSZ Közgyűlésének álláspontja szerint
            Ukrajna részeként mutatjuk, Oroszország 2014 óta megszállva tartja. Műholdképek: NASA.
          </p>
          {levels.map(([level, title]) => (
            <section key={level} className="mt-12">
              <h2 className="border-b-2 border-ink pb-2 font-head text-[24px] font-extrabold tracking-[-0.02em]">{title}</h2>
              <div className="grid gap-x-10 lg:grid-cols-2">
                {conflicts.filter((c) => c.level === level).map((c) => (
                  <details key={c.id} data-conflict={c.id} className="border-b border-ink/15 py-4">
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
