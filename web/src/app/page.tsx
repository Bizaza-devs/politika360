import { Highlighter } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { NewsReader } from "@/components/NewsReader";
import { Waitlist } from "@/components/Waitlist";
import { editionDate, getExplains, getNews } from "@/lib/news";
import { parseMarked } from "@/lib/types";

export default function Home() {
  const news = getNews();
  const explains = getExplains();
  if (news.length === 0) throw new Error("No news in content/news – run `npm run sync` after the content is written.");

  // The lead story's first marked term is opened on load, so the page starts by showing what it does.
  const demoTermId = news[0].body.flatMap(parseMarked).find((s) => s.kind === "term" && explains[s.id]) as
    | { kind: "term"; id: string }
    | undefined;

  return (
    <>
      <Header date={editionDate(news)} />
      <main id="hirek" className="flex-1">
        <div className="mx-auto max-w-[1180px] px-5 pb-2 pt-7">
          <p className="inline-flex items-center gap-2 font-head text-[15px] font-semibold">
            <Highlighter className="h-4 w-4" aria-hidden />
            Jelölj ki bármit, amit nem értesz. Az elsőt már kijelöltük neked.
          </p>
        </div>
        <div className="pt-6">
          <NewsReader news={news} explains={explains} demoTermId={demoTermId?.id} />
        </div>

        <section id="mi-ez" className="mt-10 border-t-2 border-ink">
          <div className="mx-auto grid max-w-[1180px] gap-10 px-5 py-16 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-x-14">
            <div className="max-w-[64ch]">
              <h2 className="font-head text-[34px] font-extrabold leading-tight tracking-[-0.025em]">Mi ez?</h2>
              <p className="mt-4 font-text text-[20px] leading-[1.55]">
                A Politika360 röviden és tárgyszerűen közli, mi történik a magyar és az uniós politikában. Ha egy szót, egy
                intézményt vagy egy egész mondatot nem értesz, kijelölöd, és elmagyarázzuk: mit jelent, egy hétköznapi
                példán, ha kell ábrával, és azt is, hogy mivel függ össze.
              </p>
              <div className="mt-10 grid gap-8 sm:grid-cols-2">
                <div>
                  <h3 className="font-head text-[17px] font-bold">Amit csinálunk</h3>
                  <ul className="mt-3 space-y-2.5 font-text text-[17px] leading-snug">
                    <li>Minden hír alatt ott a hivatalos forrás: az Országgyűlés, a Magyar Közlöny, az EU intézményei.</li>
                    <li>Hírportálokra linkelünk, a cikkeiket nem másoljuk.</li>
                    <li>A magyarázatok ellenőrzöttek, és a forrásuk is látszik.</li>
                    <li>Minden tartalom nyilvános a GitHubon, bárki ellenőrizheti.</li>
                  </ul>
                </div>
                <div>
                  <h3 className="font-head text-[17px] font-bold">Amit soha</h3>
                  <ul className="mt-3 space-y-2.5 font-text text-[17px] leading-snug">
                    <li>Nem mondjuk meg, kire szavazz.</li>
                    <li>Nem minősítünk: a hírben nincs „botrányos” vagy „sikeres”.</li>
                    <li>Nem fogadunk el pártpénzt, szponzort vagy politikai hirdetést.</li>
                    <li>Nem gyűjtjük, kire mit gondolsz.</li>
                  </ul>
                </div>
              </div>
              <h3 className="mt-10 font-head text-[17px] font-bold">Mennyibe kerül?</h3>
              <p className="mt-2 font-text text-[17px] leading-relaxed">
                A hírek és az ellenőrzött magyarázatok ingyenesek, és azok is maradnak. Ha egy kijelölésre még nincs kész
                magyarázat, az AI elmagyarázza: ebből napi öt ingyenes. A Prémium havi 1 490 Ft: korlátlan AI-magyarázat,
                mentett kijelölések és heti összefoglaló. Iskoláknak osztálylicenc van.
              </p>
            </div>

            <div id="varolista" className="self-start border-2 border-ink p-6">
              <h2 className="font-head text-[22px] font-extrabold tracking-[-0.02em]">Az app még készül</h2>
              <p className="mt-2 font-text text-[17px] leading-snug">
                Hagyd itt az e-mail-címed, és szólunk, amikor telefonra is letölthető.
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
