import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Hero, HERO_LEAD, HERO_TITLE } from "@/components/shell/Hero";
import { DemoNote } from "@/components/region/DemoNote";
import { Footer } from "@/components/Footer";
import { CountryPortrait } from "@/components/map/CountryPortrait";
import { COUNTRY_INFO, getCountry, type CountryInfo } from "@/lib/countries";

export const metadata: Metadata = {
  title: "Hírek országonként – Politika360",
  description: "Mi történik Bulgáriában, Írországban vagy Spanyolországban? Európa országainak politikai hírei a saját lapjaikból, magyarul.",
};

function Row({ c }: { c: CountryInfo }) {
  const doc = getCountry(c.code);
  const top = doc?.stories[0];
  return (
    <li>
      <Link href={`/orszagok/${c.slug}/`} data-country-row={c.code} className="card group flex h-full items-center gap-4 p-3 pr-5 hover:border-sky">
        <span className="night grid size-[84px] shrink-0 place-items-center overflow-hidden rounded-xl">
          <CountryPortrait code={c.code} className="size-[96px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="font-head text-[19px] font-extrabold tracking-[-0.02em] group-hover:text-sky">{c.name}</span>
            {doc && <span className="shrink-0 font-head text-[12.5px] text-ink-soft">{doc.outlets.length} lap</span>}
          </span>
          <span className="mt-0.5 line-clamp-2 font-text text-[16px] leading-snug text-ink-soft">{top ? (top.titleHu ?? top.reports[0].title) : "Hamarosan jönnek a hírek."}</span>
        </span>
      </Link>
    </li>
  );
}

export default function CountriesPage() {
  const sources = COUNTRY_INFO.reduce((n, c) => n + (getCountry(c.code)?.outlets.length ?? 0), 0);
  const members = COUNTRY_INFO.filter((c) => c.euMember);
  return (
    <>
      <Header hero />
      <Hero>
        <h1 className={HERO_TITLE}>Hírek országonként</h1>
        <p className={HERO_LEAD}>
          Válassz egy országot, és megmutatjuk, miről ír most a saját sajtója, magyarul.
          {sources > 0 && ` Összesen ${sources} lap és közmédium híreit figyeljük.`}
        </p>
        <DemoNote className="mt-5 max-w-[62ch]" />
        <Link href="/terkep/europa/" className="btn mt-6 font-head">Válassz a térképen</Link>
      </Hero>
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-5 pb-20 pt-4">
        <h2 className="mt-8 font-head text-[24px] font-extrabold tracking-[-0.02em]">Az EU 27 tagállama</h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{members.map((c) => <Row key={c.code} c={c} />)}</ul>
        <h2 className="mt-8 font-head text-[24px] font-extrabold tracking-[-0.02em]">Európa az EU-n kívül</h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{COUNTRY_INFO.filter((c) => !c.euMember).map((c) => <Row key={c.code} c={c} />)}</ul>
        <p className="mt-10 font-head text-[14px] text-ink-soft">
          Ki vezeti a tagállamokat, és hány képviselőt küldenek az Európai Parlamentbe?{" "}
          <Link href="/terkep/europa/" className="font-semibold text-ink underline underline-offset-[3px] hover:text-sky">
            Nézd meg a térképen
          </Link>
        </p>
      </main>
      <Footer />
    </>
  );
}
