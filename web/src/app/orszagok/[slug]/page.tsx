import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Hero } from "@/components/shell/Hero";
import { CountryPortrait } from "@/components/map/CountryPortrait";
import { DemoNote } from "@/components/region/DemoNote";
import { Footer } from "@/components/Footer";
import { CountryPicker } from "@/components/countries/CountryPicker";
import { CountryStories } from "@/components/countries/CountryStories";
import { getEuropePeople } from "@/lib/europePeople";
import { COUNTRY_INFO, euFacts, euVerifiedAt, getCountry } from "@/lib/countries";

export const dynamicParams = false;
export const generateStaticParams = () => COUNTRY_INFO.map(({ slug }) => ({ slug }));
const infoOf = (slug: string) => COUNTRY_INFO.find((c) => c.slug === slug)!;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = infoOf((await params).slug);
  return { title: `${name}: friss politikai hírek – Politika360`, description: `${name} politikai hírei a saját lapjaiból, magyarul, az eredeti cikkek linkjével.` };
}

const fmt = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" });
const cap = (s: string) => s.charAt(0).toLocaleUpperCase("hu") + s.slice(1);

export default async function CountryPage({ params }: Props) {
  const c = infoOf((await params).slug);
  const doc = getCountry(c.code);
  const facts = euFacts(c.code);
  const hungarian = c.code === "HU";
  const translated = doc?.stories.some((s) => s.titleHu) && !hungarian;
  return (
    <>
      <Header hero />
      <Hero>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/orszagok/" className="font-head text-[14px] font-semibold underline underline-offset-[3px] hover:text-sky">
            Minden ország
          </Link>
          <CountryPicker countries={COUNTRY_INFO} current={c.slug} />
        </div>
        <div className="items-center lg:grid lg:grid-cols-[minmax(0,1fr)_380px]">
          <div>
        <h1 className="mt-6 font-head text-[46px] font-extrabold leading-[0.98] tracking-[-0.045em] sm:text-[84px]">{c.name}</h1>
        <p className="mt-4">
          <Link href={`/orszagok/${c.slug}/politikusok/`} data-country-politicians className="btn font-head text-[15px]">
            <span>Politikusok</span>&nbsp;({getEuropePeople(c.code).length})
          </Link>
        </p>
        {doc && (
          <p className="mt-3 max-w-[62ch] font-text text-[19px] leading-[1.5] text-ink-soft">
            {hungarian ? "Miről írnak most a magyar lapok." : "Miről ír most az ország saját sajtója."} Frissítve: {fmt.format(new Date(doc.translatedAt ?? doc.generatedAt))}.
          </p>
        )}
        {!hungarian && <DemoNote className="mt-5 max-w-[62ch]" />}
          </div>
          <CountryPortrait code={c.code} className="mx-auto -mb-10 -mt-4 w-[280px] lg:-mb-20 lg:mt-0 lg:w-[380px]" />
        </div>
      </Hero>
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-5 pb-20">
        <div className="grid gap-x-14 gap-y-12 pt-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            {doc?.stories.length ? (
              <CountryStories stories={doc.stories} outlets={doc.outlets} code={c.code} />
            ) : (
              <p className="font-text text-[19px]">Hamarosan jönnek a hírek.</p>
            )}
          </div>
          <aside className="space-y-9 font-head text-[14px] leading-snug">
            {facts && (
              <section aria-labelledby="ki-vezeti">
                <h2 id="ki-vezeti" className="text-[18px] font-extrabold">Ki vezeti?</h2>
                <dl className="mt-2 divide-y divide-line border-y border-line">
                  {[[cap(facts.headOfGovernment.title), facts.headOfGovernment.name], [cap(facts.headOfState.title), facts.headOfState.name], ["Parlament", facts.parliament], ["EP-képviselők", `${facts.epSeats} fő`]].map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[120px_minmax(0,1fr)] gap-3 py-2">
                      <dt className="text-ink-soft">{k}</dt>
                      <dd className="font-semibold">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-2 text-[13px] text-ink-soft">
                  <a href={facts.source} target="_blank" rel="noopener" className="underline underline-offset-2">Az EU országoldala</a>, ellenőrizve: {euVerifiedAt}.{" "}
                  <Link href={`/terkep/europa/#${c.code}`} className="underline underline-offset-2">A térképen</Link>
                </p>
              </section>
            )}
            {doc && (
              <section aria-labelledby="forraslapok">
                <h2 id="forraslapok" className="text-[18px] font-extrabold">Ezeket a lapokat figyeljük</h2>
                <ul className="mt-2 space-y-1.5" data-country-sources>
                  {doc.outlets.map((o) => (
                    <li key={o.id}>
                      <a href={o.url} target="_blank" rel="noopener" className="font-semibold underline decoration-ink/30 underline-offset-[3px] hover:text-sky">{o.name}</a>
                      {doc.failed.includes(o.id) && <span className="text-ink-soft"> (most nem elérhető)</span>}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[13px] text-ink-soft">
                  {translated && `A címeket és az összefoglalókat AI fordította és írta a lapok címei és bevezetői alapján (${doc.model}), és minden hírt összevetettünk a forrásával. Tévedhet: a részletekért nyisd meg az eredeti cikket. `}
                  {!translated && !hungarian && "Ezeket a címeket még nem fordítottuk le. "}
                  A lapokat nem címkézzük politikailag. <Link href="/hogyan-dolgozunk/" className="underline underline-offset-2">Hogyan dolgozunk</Link>
                </p>
              </section>
            )}
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
