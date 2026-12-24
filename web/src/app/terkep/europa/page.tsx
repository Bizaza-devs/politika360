import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { EuropeMap, type MapCountry } from "@/components/map/EuropeMap";
import { MapTabs } from "@/components/map/MapTabs";
import { COUNTRY_INFO, euFacts, euVerifiedAt, getCountry } from "@/lib/countries";
import { getEuropePeople } from "@/lib/europePeople";

export const metadata: Metadata = {
  title: "Európa térképe: 42 ország – Politika360",
  description: "Válassz egy országot a térképen: ki vezeti, miről ír a sajtója, kik a politikusai, és mit kell tudni róla az EU-ban.",
};

export default function EuropePage() {
  const countries: MapCountry[] = COUNTRY_INFO.map(({ code, name }) => {
    const eu = euFacts(code);
    const people = getEuropePeople(code);
    const same = eu && eu.headOfState.name === eu.headOfGovernment.name;
    return {
      code,
      name,
      politicians: people.length,
      leaders: eu
        ? [eu.headOfState, ...(same ? [] : [eu.headOfGovernment])]
        : people.filter((p) => p.office === "hos" || p.office === "hog").map(({ title, name: n }) => ({ title, name: n })),
      headlines: (getCountry(code)?.stories ?? []).slice(0, 3).map((s) => s.titleHu ?? s.reports[0].title),
      ...(eu ? { eu: { capital: eu.capital, since: eu.euMemberSince, system: eu.system, parliament: eu.parliament, currency: eu.currency, seats: eu.epSeats, source: eu.source } } : {}),
    };
  });
  return (
    <>
      <Header hero />
      <main className="night flex-1">
        <div className="mx-auto max-w-[1240px] px-5 pb-16 pt-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-head text-[34px] font-extrabold tracking-[-0.035em] sm:text-[44px]">Európa térképe</h1>
            <MapTabs current="europe" />
          </div>
          <EuropeMap countries={countries} verifiedAt={euVerifiedAt} />
        </div>
      </main>
      <Footer />
    </>
  );
}
