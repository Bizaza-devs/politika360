import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Politika360 iskoláknak – aktuális politika, érthetően",
  description:
    "Osztály- és iskolai licenc: a heti politikai hírek forrással, és minden fogalom egy kijelöléssel elmagyarázva. Pártatlan, reklám nélkül.",
};

const points = [
  {
    title: "A heti hír mint óraindító",
    text: "Kiosztasz egy hírt, a diákok elolvassák, és amit nem értenek, kijelölik. Az órán abból indultok, amit a legtöbben jelöltek ki.",
  },
  {
    title: "Látod, hol akadnak el",
    text: "Osztályszinten, név nélkül látod, melyik fogalmat jelölték ki a legtöbben. Senkit nem rangsorolunk.",
  },
  {
    title: "Forrás minden mondat mögött",
    text: "Minden hír hivatalos forrásra épül, a magyarázatok ellenőrzöttek. Hírportálokra csak linkelünk.",
  },
  {
    title: "Kevés adat",
    text: "Becenév, e-mail és a kijelölések. Nincs helyadat, nincs politikai preferencia, nincs profilalapú ajánlás. Adatkezelési megállapodás az iskolával.",
  },
];

export default function Schools() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <section className="mx-auto max-w-[1180px] px-5 pb-12 pt-14">
          <h1 className="max-w-[18ch] font-head text-[40px] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-[56px]">
            Aktuális politika órán, úgy, hogy mindenki értse.
          </h1>
          <p className="mt-5 max-w-[56ch] font-text text-[21px] leading-[1.5]">
            A diákok ugyanazt a hírt olvassák, és amit nem értenek, kijelölik. A Politika360 elmagyarázza, te pedig látod,
            hol akadt el az osztály.
          </p>
        </section>

        <section className="border-t-2 border-ink">
          <dl className="mx-auto grid max-w-[1180px] gap-x-14 gap-y-10 px-5 py-14 md:grid-cols-2">
            {points.map((p) => (
              <div key={p.title} className="max-w-[52ch]">
                <dt className="font-head text-[19px] font-bold">{p.title}</dt>
                <dd className="mt-2 font-text text-[18px] leading-[1.55]">{p.text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border-t-2 border-ink">
          <div className="mx-auto max-w-[1180px] px-5 py-14">
            <h2 className="font-head text-[30px] font-extrabold tracking-[-0.025em]">Licencek</h2>
            <table className="mt-6 w-full max-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b-2 border-ink font-head text-[13px] text-ink-soft">
                  <th className="py-2 pr-4 font-semibold">Csomag</th>
                  <th className="py-2 pr-4 font-semibold">Kinek</th>
                  <th className="py-2 text-right font-semibold">Ár</th>
                </tr>
              </thead>
              <tbody className="font-text text-[18px]">
                <tr className="border-b border-ink/15">
                  <td className="py-3 pr-4 font-head font-bold">Osztálylicenc</td>
                  <td className="py-3 pr-4">Max. 35 diák + 1 tanár, a diákoknak Prémium</td>
                  <td className="py-3 text-right font-head font-bold tabular-nums">29 900 Ft/tanév</td>
                </tr>
                <tr className="border-b border-ink/15">
                  <td className="py-3 pr-4 font-head font-bold">Iskolai licenc</td>
                  <td className="py-3 pr-4">Korlátlan osztály egy intézményben</td>
                  <td className="py-3 text-right font-head font-bold tabular-nums">149 000 Ft/tanév</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-4 max-w-[60ch] font-text text-[16px] text-ink-soft">
              A prototípus tervezett árai. A diákoknak nem kell bankkártya: az iskola fizet, tanévre. Az első félév egy pilot
              iskolának ingyenes, cserébe visszajelzést kérünk.
            </p>
            <Link
              href="/#varolista"
              className="mt-8 inline-block border-2 border-ink bg-marker px-6 py-3 font-head text-[15px] font-bold shadow-[3px_3px_0_var(--color-ink)]"
            >
              Jelentkezem a pilotra
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
