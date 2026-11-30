import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, ClipboardList, Lock, Presentation, School, Users } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { getTopicIndex } from "@/lib/content";
import { asset } from "@/lib/asset";

export const metadata: Metadata = {
  title: "Politika360 iskoláknak – állampolgári ismeretek, pártatlanul",
  description:
    "Osztály- és iskolai licenc: kész témakártyák forrásokkal, kiosztható témák, anonim kvíz-összesítő. Pártatlan, forrásolt tartalom 16–25 éveseknek.",
};

const benefits = [
  { icon: ClipboardList, title: "Kész óraanyag", text: "Témakártyák három hosszban, forrásokkal és kvízzel. Egy 45 perces óra eleje vagy házi feladat, előkészítés nélkül." },
  { icon: Presentation, title: "Tanári felület", text: "Témát oszthatsz ki az osztálynak, és látod, hányan olvasták el és oldották meg a kvízt." },
  { icon: Users, title: "Anonim összesítő", text: "A kvízeredményeket osztályszinten látod, név nélkül. Senkit nem rangsorolunk." },
  { icon: BadgeCheck, title: "Pártatlan és forrásolt", text: "Minden állítás hivatalos intézményi forrásra épül, a vitatott témáknál több nézőpont áll egymás mellett." },
  { icon: Lock, title: "Adatvédelem kiskorúaknak", text: "Csak becenév, e-mail és kvízállás. Nincs helyadat, nincs politikai preferencia, nincs profilalapú ajánlás. Adatkezelési megállapodás az iskolával." },
  { icon: School, title: "Ingyenes pilot", text: "Az első félév egy pilot iskolának ingyenes, cserébe visszajelzést kérünk." },
];

export default function Schools() {
  const topics = getTopicIndex();
  return (
    <>
      <Header />
      <main className="flex-1">
        <section className="bg-navy-900 text-white">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 md:grid-cols-[1fr_260px] md:py-24">
            <div>
              <p className="text-sm font-semibold uppercase tracking-widest text-coral-500">Iskoláknak</p>
              <h1 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">
                Állampolgári ismeretek úgy, ahogy a diákjaid olvasnak.
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-navy-100">
                Rövid, forrásolt témakártyák a magyar és az uniós intézményekről, nézőpontokkal és kvízzel. Pártatlanul,
                reklám nélkül.
              </p>
              <Link href="#ajanlat" className="mt-8 inline-block rounded-full bg-coral-500 px-6 py-3 font-semibold text-navy-900 hover:bg-coral-600">
                Licencek és árak
              </Link>
            </div>
            <img src={asset("/mascot/idle.webp")} alt="Pötty, a Politika360 kabalája" width={512} height={512} className="mx-auto w-48 md:w-full" />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-3xl font-bold">Mit kap az osztály?</h2>
          <ul className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {benefits.map((b) => (
              <li key={b.title} className="rounded-[22px] bg-navy-50 p-6 ring-1 ring-navy-100">
                <b.icon className="h-6 w-6 text-coral-600" aria-hidden />
                <h3 className="mt-4 text-lg font-semibold">{b.title}</h3>
                <p className="mt-2 leading-relaxed text-navy-700">{b.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-navy-50 py-20">
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="text-3xl font-bold">Témák, amelyek már elérhetők</h2>
            <p className="mt-3 text-lg text-muted">Mindegyik forrásokkal, három hosszban és öt kvízkérdéssel.</p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {topics.map((t) => (
                <li key={t.slug} className="rounded-2xl bg-white p-4 ring-1 ring-navy-100">
                  <span className="text-xs font-semibold text-navy-500">{t.category}</span>
                  <p className="mt-1 font-medium">{t.title}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="ajanlat" className="mx-auto max-w-4xl px-5 py-20">
          <h2 className="text-3xl font-bold">Licencek</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <div className="rounded-[22px] p-6 ring-1 ring-navy-100">
              <h3 className="text-lg font-semibold">Osztálylicenc</h3>
              <p className="mt-3">
                <span className="font-display text-4xl font-bold">29 900 Ft</span>
                <span className="text-muted">/tanév</span>
              </p>
              <p className="mt-3 text-navy-700">Max. 35 diák + 1 tanár. Kb. 85 Ft diákonként havonta.</p>
            </div>
            <div className="rounded-[22px] bg-navy-900 p-6 text-white ring-2 ring-coral-500">
              <h3 className="text-lg font-semibold">Iskolai licenc</h3>
              <p className="mt-3">
                <span className="font-display text-4xl font-bold">149 000 Ft</span>
                <span className="text-navy-300">/tanév</span>
              </p>
              <p className="mt-3 text-navy-100">Korlátlan osztály egy intézményben. Öt osztálytól olcsóbb.</p>
            </div>
          </div>
          <p className="mt-6 text-sm text-muted">
            Az árak a prototípus tervezett árai. A diákoknak nem kell bankkártya: az iskola fizet, tanévre.
          </p>
          <Link href="/#varolista" className="mt-8 inline-block rounded-full bg-coral-500 px-6 py-3 font-semibold text-navy-900 hover:bg-coral-600">
            Jelentkezem a pilotra
          </Link>
        </section>
      </main>
      <Footer />
    </>
  );
}
