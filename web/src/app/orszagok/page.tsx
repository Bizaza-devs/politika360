import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CountryMap } from "@/components/map/CountryMap";
import { COUNTRY_INFO, getCountry, type CountryInfo } from "@/lib/countries";

export const metadata: Metadata = {
  title: "Hírek országonként – Politika360",
  description: "Mi történik Bulgáriában, Írországban vagy Spanyolországban? Európa országainak politikai hírei a saját lapjaikból, magyarul.",
};

function Row({ c }: { c: CountryInfo }) {
  const doc = getCountry(c.code);
  const top = doc?.stories[0];
  return (
    <li className="border-b border-ink/15">
      <Link href={`/orszagok/${c.slug}/`} data-country-row={c.code} className="group block py-4">
        <span className="flex items-baseline justify-between gap-4">
          <span className="font-head text-[21px] font-extrabold tracking-[-0.02em] group-hover:underline">{c.name}</span>
          {doc && <span className="shrink-0 font-head text-[13px] text-ink-soft">{doc.outlets.length} lap</span>}
        </span>
        <span className="mt-1 line-clamp-2 font-text text-[17px] leading-snug text-ink-soft">{top ? (top.titleHu ?? top.reports[0].title) : "Hamarosan jönnek a hírek."}</span>
      </Link>
    </li>
  );
}

export default function CountriesPage() {
  const sources = COUNTRY_INFO.reduce((n, c) => n + (getCountry(c.code)?.outlets.length ?? 0), 0);
  const members = COUNTRY_INFO.filter((c) => c.euMember);
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-5 pb-20 pt-12">
        <h1 className="font-head text-[40px] font-extrabold leading-[1.04] tracking-[-0.035em] sm:text-[56px]">Hírek országonként</h1>
        <p className="mt-4 max-w-[60ch] font-text text-[20px] leading-[1.5]">
          Válassz egy országot, és megmutatjuk, miről ír most a saját sajtója, magyarul.
          {sources > 0 && ` Összesen ${sources} lap és közmédium híreit figyeljük.`}
        </p>
        <CountryMap />
        <h2 className="mt-12 border-b-2 border-ink pb-2 font-head text-[24px] font-extrabold tracking-[-0.02em]">Az EU 27 tagállama</h2>
        <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">{members.map((c) => <Row key={c.code} c={c} />)}</ul>
        <h2 className="mt-12 border-b-2 border-ink pb-2 font-head text-[24px] font-extrabold tracking-[-0.02em]">Európa az EU-n kívül</h2>
        <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">{COUNTRY_INFO.filter((c) => !c.euMember).map((c) => <Row key={c.code} c={c} />)}</ul>
        <p className="mt-10 font-head text-[14px] text-ink-soft">
          Ki vezeti a tagállamokat, és hány képviselőt küldenek az Európai Parlamentbe?{" "}
          <Link href="/eu/" className="font-semibold text-ink underline underline-offset-[3px] hover:bg-marker">
            Nézd meg az EU-térképen
          </Link>
        </p>
      </main>
      <Footer />
    </>
  );
}
