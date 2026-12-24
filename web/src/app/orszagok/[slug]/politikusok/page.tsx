import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Hero } from "@/components/shell/Hero";
import { Footer } from "@/components/Footer";
import { CountryPeople } from "@/components/countries/CountryPeople";
import { CountryPicker } from "@/components/countries/CountryPicker";
import { COUNTRY_INFO } from "@/lib/countries";
import { getEuropePeople, peopleVerifiedAt } from "@/lib/europePeople";
import { huDate } from "@/lib/people";

export const dynamicParams = false;
export const generateStaticParams = () => COUNTRY_INFO.map(({ slug }) => ({ slug }));
type Props = { params: Promise<{ slug: string }> };
const infoOf = (slug: string) => COUNTRY_INFO.find((c) => c.slug === slug)!;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = infoOf((await params).slug);
  return { title: `${name}: politikusok – Politika360`, description: `${name} vezetői és európai parlamenti képviselői, mindenki mellett a forrásokkal.` };
}

export default async function CountryPoliticiansPage({ params }: Props) {
  const c = infoOf((await params).slug);
  const people = getEuropePeople(c.code);
  return (
    <>
      <Header hero />
      <Hero>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={`/orszagok/${c.slug}/`} className="font-head text-[14px] font-semibold underline underline-offset-[3px] hover:text-sky">
            Az ország hírei
          </Link>
          <CountryPicker countries={COUNTRY_INFO} current={c.slug} people />
        </div>
        <h1 className="mt-6 font-head text-[44px] font-extrabold leading-[1] tracking-[-0.04em] sm:text-[68px]">{c.name}</h1>
        <p className="mt-3 font-head text-[20px] font-bold">Politikusok</p>
      </Hero>
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-5 pb-20 pt-4">
        {c.code === "HU" && (
          <p className="mb-8 max-w-[62ch] font-text text-[19px] leading-[1.5]">
            <Link href="/politikusok/" className="underline underline-offset-[3px] hover:text-sky">
              A magyar vezetők és miniszterek életútja, időrendben
            </Link>
          </p>
        )}
        <CountryPeople people={people} />
        <p className="mt-12 max-w-[70ch] font-head text-[13px] leading-snug text-ink-soft">
          Kik vannak a listán: az állam- és a kormányfő, a külügyminiszter, a parlament elnökei és az ország minden EP-képviselője. A vezetőket a
          Wikipédia és legalább egy másik forrás is megerősíti; az EP-képviselők az Európai Parlament hivatalos névsorából vannak. Ellenőrizve: {huDate(peopleVerifiedAt)}
        </p>
      </main>
      <Footer />
    </>
  );
}
