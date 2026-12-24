import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { NewsReader } from "@/components/NewsReader";
import { Waitlist } from "@/components/Waitlist";
import { HomeRedirect } from "@/components/region/HomeRedirect";
import { COUNTRY_INFO } from "@/lib/countries";
import { GlobeHero } from "@/components/globe/GlobeHero";
import conflicts from "@/content/conflicts.json";
import { frontFeed } from "@/lib/slim";
import { getExplains, getFeed, getNews } from "@/lib/news";

export default function Home() {
  const news = getNews();
  const explains = getExplains();
  const feed = frontFeed(getFeed());
  const pins = conflicts.conflicts.map(({ id, name, lat, lng, level }) => ({ id, name, lat, lng, major: level === "major" }));
  if (news.length === 0) throw new Error("No news in content/news – run `npm run sync` after the content is written.");

  return (
    <>
      <HomeRedirect />
      <Header hero />
      <main id="hirek" className="flex-1">
        <NewsReader globe={<GlobeHero pins={pins} />} news={news} explains={explains} feed={feed} countries={COUNTRY_INFO.map(({ name, slug }) => ({ name, slug }))} />

        <section id="mi-ez" className="mt-16 border-t border-line">
          <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-16 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-x-14">
            <div className="max-w-[64ch]">
              <h2 className="font-head text-[34px] font-extrabold leading-tight tracking-[-0.03em]">Mi ez?</h2>
              <p className="mt-4 font-text text-[20px] leading-[1.55]">
                A Politika360 egy helyre gyűjti a politikai híreket: 13 magyar lapból a politikai paletta mindkét oldaláról,
                az EU intézményeinek közleményeiből és nagy nemzetközi lapokból, és megmutatja, ki írt egy történetről. A
                legtöbbet tárgyalt híreket semlegesen, saját szavainkkal kiírjuk, a fogalmakat kiemeljük. Ha valamit nem
                értesz, kijelölöd, és a cikk összefüggésében elmagyarázzuk: mit jelent itt, és miért fontos.
              </p>
              <div className="mt-10 grid gap-8 sm:grid-cols-2">
                <div>
                  <h3 className="font-head text-[17px] font-bold">Amit csinálunk</h3>
                  <ul className="mt-3 space-y-2.5 font-text text-[17px] leading-snug">
                    <li>Naponta többször összegyűjtjük a címeket 13 magyar lapból, az uniós intézményektől és nemzetközi lapoktól, és egybevonjuk, ami ugyanarról szól.</li>
                    <li>A lapokra linkelünk, a cikkeiket nem másoljuk.</li>
                    <li>A legalább három lap által megírt híreket a Gemini AI semlegesen, saját szavaival kiírja, és elmagyarázza a fogalmakat. Ezt mindig jelöljük, és nem másol szöveget.</li>
                    <li>A saját rövid híreink hivatalos forrásra épülnek, a magyarázatok ellenőrzöttek.</li>
                    <li>Minden tartalom és a lapok listája nyilvános a GitHubon.</li>
                  </ul>
                </div>
                <div>
                  <h3 className="font-head text-[17px] font-bold">Amit soha</h3>
                  <ul className="mt-3 space-y-2.5 font-text text-[17px] leading-snug">
                    <li>Nem mondjuk meg, kire szavazz.</li>
                    <li>Nem címkézzük a lapokat, és nem rangsoroljuk őket.</li>
                    <li>Nem fogadunk el pártpénzt, szponzort vagy politikai hirdetést.</li>
                    <li>Nem gyűjtjük, kire mit gondolsz.</li>
                  </ul>
                </div>
              </div>
              <h3 className="mt-10 font-head text-[17px] font-bold">Mennyibe kerül?</h3>
              <p className="mt-2 font-text text-[17px] leading-relaxed">
                A hírek és az ellenőrzött magyarázatok ingyenesek, és azok is maradnak. Ha egy kijelölésre még nincs kész
                magyarázat, az AI elmagyarázza: ebből napi öt ingyenes. A Prémium havi 1 490 Ft: korlátlan AI-magyarázat,
                mentett kijelölések minden eszközön és heti összefoglaló. Iskoláknak osztálylicenc van.
              </p>
            </div>

            <div id="varolista" className="self-start rounded-2xl border border-line bg-surface p-6 shadow-xl shadow-ink/10">
              <h2 className="font-head text-[22px] font-extrabold tracking-[-0.02em]">Az app még készül</h2>
              <p className="mt-2 font-text text-[17px] leading-snug">
                Így néz majd ki a várólista. Ez még csak minta: a címed nem megy el sehova, és nem is mentjük.
              </p>
              <div className="mt-5">
                <Waitlist />
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
