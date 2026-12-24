import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Hero, HERO_LEAD, HERO_TITLE } from "@/components/shell/Hero";
import { Footer } from "@/components/Footer";
import { reportUrl } from "@/components/ReportError";
import { getFeed } from "@/lib/news";

export const metadata: Metadata = {
  title: "Hogyan dolgozunk – Politika360",
  description: "Honnan jönnek a hírek, mire használjuk az AI-t és hogyan ellenőrizzük, milyen szabályok szerint írunk, és mit nem csinálunk soha.",
};

const H2 = "mt-12 font-head text-[24px] font-extrabold tracking-[-0.02em]";
const P = "mt-3 font-text text-[18px] leading-[1.6]";
const LI = "font-text text-[18px] leading-[1.55]";

export default function HowWeWork() {
  const outlets = getFeed()?.outlets ?? [];
  const names = (g: string) =>
    outlets
      .filter((o) => o.group === g)
      .map((o) => o.name.replace(/­/g, ""))
      .join(", ");

  return (
    <>
      <Header hero />
      <main className="flex-1">
        <Hero width="max-w-[760px]">
          <Link href="/" className="font-head text-[14px] font-semibold underline underline-offset-[3px] hover:text-sky">
            Vissza a hírekhez
          </Link>
          <h1 className={`mt-6 ${HERO_TITLE}`}>Hogyan dolgozunk</h1>
          <p className={HERO_LEAD}>
            Mit veszünk át, mit ír az AI, mit ellenőrzünk és hogyan, és mit nem csinálunk soha.
          </p>

        </Hero>
        <div className="mx-auto max-w-[760px] px-5 pb-20">
          <h2 className={H2}>Honnan jönnek a hírek?</h2>
          <p className={P}>
            Naponta többször letöltjük a lapok nyilvános hírcsatornáit (RSS), és összevonjuk a címeket, amelyek ugyanarról szólnak. Csak a címet és a
            rövid bevezetőt használjuk, a cikkek szövegét nem. Minden hírnél felsoroljuk, melyik lap írt róla, és a cikkükre linkelünk.
          </p>
          <ul className="mt-4 space-y-2 font-head text-[15px] leading-snug">
            <li>
              <span className="font-bold">Magyar lapok:</span> <span className="text-ink-soft">{names("hu")}</span>
            </li>
            <li>
              <span className="font-bold">Az EU intézményei:</span> <span className="text-ink-soft">{names("eu")}</span>
            </li>
            <li>
              <span className="font-bold">Nemzetközi lapok:</span> <span className="text-ink-soft">{names("world")}</span>
            </li>
          </ul>
          <p className={P}>
            A lapokat nem címkézzük és nem rangsoroljuk. A pontsor egy hír mellett azt mutatja, hány lap írt róla. Ha egy lap hírcsatornája épp nem
            érhető el, a pontja halvány és szaggatott: ez nem azt jelenti, hogy nem írt a hírről.
          </p>

          <p className={P}>
            Az <Link href="/orszagok/" className="underline underline-offset-[3px] hover:text-sky">országoldalakon</Link> Európa többi országának
            saját lapjait figyeljük, országonként legfeljebb húszat. Ezeknek a címét az AI magyarra fordítja, és legfeljebb két mondatban összefoglalja, amit a lap
            bevezetője közöl. Egy második ellenőrzés kiveszi, amit a forrás nem támaszt alá. Az eredeti címet mindig odaírjuk, a cikkre linkelve.
            Vannak lapok, amelyek nem engedik be a gépi letöltést: ezeket nem kerüljük meg, így egy-egy országból hiányozhat fontos lap. Néhány országban a sajtó egy része állami irányítás alatt áll; az állami hírügynökségeknél ezt a névnél jelezzük.
          </p>

          <h2 className={H2}>Mire használjuk az AI-t?</h2>
          <p className={P}>
            A legtöbb lap által megírt történeteket a Google Gemini modellje írja meg magyarul, a lapok címei és bevezetői alapján. Az AI-t a
            fogalmak magyarázatára is használjuk. Minden AI-szöveg mellett ott van, hogy AI írta, melyik modell és mikor.
          </p>
          <p className={P}>A hír hossza a forrásokhoz igazodik: ha a lapok három rövid bevezetőt írtak, a hír is rövid lesz. Nem töltjük fel szöveggel.</p>
          <p className={P}>
            Egy hír két részből áll. Az <strong>Amit tudunk</strong> rész csak azt írja le a saját szavainkkal, amit legalább két lap
            egybehangzóan közöl, vagy amit hivatalos forrás (például az EU intézményei) közöl. A <strong>Ki mit ír</strong> részben az áll,
            amit csak egy-egy lap ír: minden mondat a lap nevével kezdődik, mellette a szerző neve (ha a lap megadja) és az eredeti cikk linkje.
            Ha a lapok másként írják le ugyanazt, a változatok egymás mellett, hasonló hosszban szerepelnek, és egyiket sem vesszük át.
            Ha csak néhány lap írt valamiről, azt jelezzük, és nem találunk ki „másik oldalt”.
          </p>

          <h2 className={H2}>Hogyan ellenőrizzük?</h2>
          <ol className="mt-4 list-decimal space-y-3 pl-6">
            <li className={LI}>
              Az AI minden mondat mellé megadja, melyik lap címére vagy bevezetőjére épül. Ha egy mondat nem jelöl meg forrást, kivesszük.
            </li>
            <li className={LI}>Ha egy mondatban olyan szám áll, amely a megjelölt forrásban nincs benne, a mondatot kivesszük.</li>
            <li className={LI}>
              Egy második, külön AI-hívás mondatonként összeveti a szöveget a forrásokkal. Amit a források nem támasztanak alá (új részlet,
              reakció, ok, idézet), azt kivesszük. A hír alján jelezzük, hány mondatot vettünk ki.
            </li>
            <li className={LI}>
              A sablonos fordulatokat („kulcsfontosságú”, „jelentős figyelmet kapott”, „fontos lépés” és társaik) egy lista alapján kiszűrjük, és
              az ilyen mondatokat újraíratjuk vagy kivesszük.
            </li>
            <li className={LI}>Ha az AI nyolc szónál hosszabb részt másolna egy lap szövegéből, a választ eldobjuk.</li>
            <li className={LI}>
              A <span className="font-semibold">Háttér</span> rész külön áll a hírtől. Csak a Wikipédia összefoglalóiból és a saját, kézzel
              ellenőrzött magyarázatainkból dolgozik, és minden mondata mellett ott a forrása.
            </li>
          </ol>
          <p className={P}>
            Ez csökkenti a hibákat, de nem zárja ki őket. Ezért minden hír és magyarázat alatt ott a „Hibát találtam” gomb, és mindig ott vannak az
            eredeti cikkek linkjei.
          </p>

          <h2 className={H2}>Semlegesség</h2>
          <ul className="mt-4 list-disc space-y-3 pl-6">
            <li className={LI}>Nem használunk értékelő jelzőket, és nem írunk véleményt vagy jóslatot.</li>
            <li className={LI}>Politikusok, pártok és kormányok állításait nekik tulajdonítjuk, nem tényként írjuk le.</li>
            <li className={LI}>Ha a lapok másként írják le ugyanazt, mindegyik változatot ugyanakkora súllyal közöljük.</li>
            <li className={LI}>Pártnév csak akkor szerepel, ha a hír róla szól. Pártszíneket nem használunk.</li>
            <li className={LI}>A lapokat nem címkézzük politikailag: nem írjuk rájuk, hogy melyik oldalhoz tartoznak.</li>
          </ul>

          <h2 className={H2}>Amit soha</h2>
          <ul className="mt-4 list-disc space-y-3 pl-6">
            <li className={LI}>Nem mondjuk meg, kire szavazz.</li>
            <li className={LI}>Nem másoljuk a lapok cikkeit.</li>
            <li className={LI}>Nem fogadunk el pártpénzt, szponzort vagy politikai hirdetést.</li>
            <li className={LI}>Nem gyűjtjük, kinek mi a politikai véleménye.</li>
          </ul>

          <h2 className={H2}>Kapcsolat és hibajelentés</h2>
          <p className={P}>
            A Politika360 iskolai projekt. A kód, a lapok listája és minden saját magyarázat nyilvános a{" "}
            <a href="https://github.com/Bizaza-devs/politika360" target="_blank" rel="noopener" className="underline underline-offset-[3px] hover:text-sky">
              GitHubon
            </a>
            . Ha hibát találsz, a hír vagy a magyarázat alatti „Hibát találtam” gombbal jelezd, vagy{" "}
            <a
              href={reportUrl("általános", "/hogyan-dolgozunk/")}
              target="_blank"
              rel="noopener"
              className="underline underline-offset-[3px] hover:text-sky"
            >
              írj nekünk itt
            </a>
            . A jelentés nyilvános GitHub-bejegyzés lesz; ehhez GitHub-fiók kell.
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
