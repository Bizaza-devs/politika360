import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PeopleList, type PersonCard } from "@/components/PeopleList";
import { CountryPicker } from "@/components/countries/CountryPicker";
import { COUNTRY_INFO } from "@/lib/countries";
import { OfficeTimeline } from "@/components/OfficeTimeline";
import { getPeopleIndex, getPerson, storiesAbout } from "@/lib/politicians";
import { huDate } from "@/lib/people";

export const metadata: Metadata = {
  title: "Politikusok – Politika360",
  description: "Magyar politikusok életútja röviden, időrendben, minden szakasz mellett a forrással, és a róluk szóló híreink.",
};

export default function PoliticiansPage() {
  const index = getPeopleIndex();
  const people: PersonCard[] = (index?.people ?? []).map((e) => {
    const p = getPerson(e.slug);
    return {
      slug: e.slug,
      name: e.name,
      role: e.role,
      group: e.group,
      photo: p?.photo?.src,
      periods: p?.timeline.length ?? 0,
      stories: storiesAbout(e.slug).length,
    };
  });

  return (
    <>
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-[1080px] px-5 pb-20 pt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/" className="font-head text-[14px] font-semibold underline underline-offset-[3px] hover:bg-marker">
              Vissza a hírekhez
            </Link>
            <CountryPicker countries={COUNTRY_INFO} people />
          </div>
          <h1 className="mt-6 font-head text-[40px] font-extrabold leading-[1.05] tracking-[-0.035em] sm:text-[52px]">Politikusok</h1>
          <p className="mt-4 max-w-[62ch] font-text text-[21px] leading-[1.5] text-ink-soft">
            Ki honnan jött, és milyen tisztségeken át jutott oda, ahol most van. Minden életszakasz mellett ott a forrás, alatta a róla szóló
            híreink abból az időből.
          </p>
          {index && (
            <details className="mt-5 max-w-[70ch] rounded-xl border-[1.5px] border-ink/20 px-4 py-3">
              <summary className="cursor-pointer font-head text-[15px] font-bold">Kik vannak a listán, és miért ők?</summary>
              <p className="mt-2 font-text text-[17px] leading-[1.55]">{index.criterion}</p>
              <p className="mt-2 font-head text-[13px] text-ink-soft">
                Ellenőrizve: {huDate(index.verifiedAt)} ·{" "}
                {index.criterionSources.map((s, k) => (
                  <span key={s.url}>
                    {k > 0 && ", "}
                    <a href={s.url} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
                      {s.publisher}: {s.title}
                    </a>
                  </span>
                ))}
              </p>
            </details>
          )}
          <OfficeTimeline />
          <PeopleList people={people} groups={index?.groups ?? []} />
          <p className="mt-10 font-head text-[15px]">
            <Link href="/orszagok/magyarorszag/politikusok/" className="font-bold underline underline-offset-[3px] hover:bg-marker">
              Mind a 20 magyar EP-képviselő
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
