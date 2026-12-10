import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { EuMap, type EuCountry } from "@/components/eu/EuMap";
import data from "@/content/eu-countries.json";

export const metadata: Metadata = {
  title: "EU-térkép – a 27 tagállam | Politika360",
  description: "Kattints egy uniós tagállamra: államforma, államfő, kormányfő, parlament, pénznem és EP-helyek, hivatalos uniós forrással.",
};

export default function EuMapPage() {
  const countries = data.countries as EuCountry[];
  const seats = countries.reduce((n, c) => n + c.epSeats, 0);
  const euro = countries.filter((c) => c.currency.includes("EUR")).length;
  return (
    <>
      <Header />
      <main className="flex-1">
        <section className="mx-auto max-w-[1240px] px-5 pb-8 pt-12">
          <p className="font-head text-[13px] font-bold uppercase tracking-[0.1em] text-ink-soft">EU-térkép</p>
          <h1 className="mt-2 max-w-[22ch] font-head text-[40px] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-[56px]">
            Az Európai Unió 27 tagállama
          </h1>
          <p className="mt-5 max-w-[60ch] font-text text-[20px] leading-[1.5]">
            Ki vezeti, milyen a parlamentje, mivel fizetnek, és hány képviselőt küld az Európai Parlamentbe? Válassz egy
            országot. Összesen {seats} EP-képviselő, {euro} ország fizet euróval.
          </p>
          <p className="mt-3 font-head text-[13px] text-ink-soft" data-verified-at>
            ellenőrizve: {data.verifiedAt} · forrás: az EU hivatalos országoldalai (european-union.europa.eu) ·{" "}
            <Link href="/alapok/" className="underline underline-offset-2 hover:text-ink">
              Hogyan működik az EU? Alapok
            </Link>
          </p>
        </section>
        <section className="mx-auto max-w-[1240px] px-5 pb-16">
          <EuMap countries={countries} verifiedAt={data.verifiedAt} />
        </section>
      </main>
      <Footer />
    </>
  );
}
