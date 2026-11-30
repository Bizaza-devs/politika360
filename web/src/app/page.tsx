import Link from "next/link";
import {
  BadgeCheck,
  Brain,
  CalendarCheck,
  Clock,
  Flag,
  Layers,
  Map,
  MessageCircleQuestion,
  Scale,
  ShieldCheck,
  Sparkles,
  Bookmark,
  FolderGit2,
  Hand,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PhoneMockup } from "@/components/PhoneMockup";
import { SampleCard } from "@/components/SampleCard";
import { Waitlist } from "@/components/Waitlist";
import { getAllTopics } from "@/lib/content";
import { asset } from "@/lib/asset";

// Which topic the hero phone and the try-it card show.
const HERO_SLUG = "eu-a-mindennapokban";
const SAMPLE_SLUG = "eu-a-mindennapokban";

const steps = [
  {
    icon: Layers,
    title: "Görgesd a témákat",
    text: "A nap politikai témái kártyákon. Húzd félre, ami nem érdekel, mentsd el, ami igen.",
  },
  {
    icon: Clock,
    title: "Olvasd a saját tempódban",
    text: "Minden téma három hosszban: 30 másodperc, 2 perc vagy részletes. Te döntöd el, mennyi időd van.",
  },
  {
    icon: MessageCircleQuestion,
    title: "Kérdezz, és teszteld magad",
    text: "Az AI forrással válaszol a kérdéseidre, a napi kvíz pedig megmutatja, mi maradt meg.",
  },
];

const features = [
  { icon: Layers, title: "Swipe-olható hírkártyák", text: "Magyar és uniós témák röviden, vizuálisan." },
  { icon: Hand, title: "„Miért érint ez téged?”", text: "Minden témánál: mit jelent a diákmunkára, az Erasmusra, a zsebedre." },
  { icon: Scale, title: "Több nézőpont", text: "A vitatott kérdések mellett az érvek egymás mellett, egyforma súllyal." },
  { icon: Brain, title: "Kérdezd az AI-t", text: "Csak ellenőrzött tartalomból válaszol, és mindig megmutatja a forrást." },
  { icon: CalendarCheck, title: "Napi kvíz, streakkel", text: "Öt kérdés naponta. Tartsd életben a sorozatod." },
  { icon: Map, title: "EU-térkép", text: "Kattints egy országra: államforma, vezetők, parlament." },
  { icon: Bookmark, title: "Mentett témák", text: "Tedd félre, és folytasd később, bármelyik eszközön." },
  { icon: Sparkles, title: "Pötty, a kabala", text: "Gondolkodik veled, amíg az AI dolgozik, és ünnepel, ha jól válaszolsz." },
];

const principles = [
  { icon: BadgeCheck, title: "Minden állítás mögött forrás", text: "Hivatalos intézményi oldalak: Országgyűlés, Nemzeti Jogszabálytár, Nemzeti Választási Iroda, az EU intézményei. Hírportálokra csak linkelünk." },
  { icon: Scale, title: "Nézőpontok egyforma súllyal", text: "Vitatott témánál legalább két-három álláspont, azonos hosszban, értékelő jelzők nélkül." },
  { icon: Brain, title: "Az AI nem talál ki semmit", text: "Csak az ellenőrzött témákon belül válaszol, minden válasz alatt ott a forrás. Ha nem tudja, megmondja." },
  { icon: Flag, title: "Nincs pártpénz, nincs szponzor", text: "Előfizetésből és iskolai licencből működünk. Politikai hirdetést nem fogadunk el." },
  { icon: FolderGit2, title: "Nyílt módszertan", text: "A forráskód és minden témakártya nyilvános a GitHubon. Bárki ellenőrizheti, és jelezheti, ha hibát talál." },
  { icon: ShieldCheck, title: "Minimális adat", text: "16 év körüli felhasználóknak is: csak a működéshez szükséges adatot kérjük, GDPR szerint." },
];

const faq = [
  {
    q: "Megmondja az app, kire szavazzak?",
    a: "Nem. Ez az egyetlen dolog, amit soha nem csinálunk. Megmutatjuk, miről szól egy kérdés, milyen érvek vannak, és hol olvashatsz tovább. A döntés a tiéd.",
  },
  {
    q: "Honnan tudjam, hogy nem elfogult?",
    a: "Minden állítás mellett ott a hivatalos forrás, a vitatott témáknál az érvek egymás mellett, egyforma hosszban szerepelnek, és a teljes tartalom nyilvános a GitHubon. Ha mégis egyoldalúnak látsz valamit, jelezd, és javítjuk.",
  },
  {
    q: "Mi van, ha az AI téved?",
    a: "Az AI csak az ellenőrzött témakártyákból dolgozik, és minden válasz alatt megmutatja a forrást, így ellenőrizni tudod. Ha egy kérdés kívül esik az ellenőrzött tartalmon, ezt megmondja, és nem találgat.",
  },
  {
    q: "Mennyibe kerül?",
    a: "Az információ soha nincs fizetőfal mögött: minden témakártya, mindhárom hossz, a nézőpontok, a kvíz és az EU-térkép ingyenes. A Prémium (1 490 Ft/hó) kényelmi funkciókat ad: korlátlan AI-kérdés, korlátlan mentés, heti összefoglaló. Iskoláknak osztály- és iskolai licenc van.",
  },
  {
    q: "Kell regisztrálni?",
    a: "A témák olvasásához nem. A mentéshez és a streakhez egy e-mail-cím elég, mást nem kérünk.",
  },
  {
    q: "Mikor indul?",
    a: "Most prototípus, iskolai projektként készül. Iratkozz fel a várólistára, és szólunk, amikor elindul.",
  },
];

export default function Home() {
  const topics = getAllTopics();
  const hero = topics.find((t) => t.slug === HERO_SLUG) ?? topics[0];
  const sample = topics.find((t) => t.slug === SAMPLE_SLUG) ?? topics[0];
  const others = topics.filter((t) => t.slug !== hero.slug);

  return (
    <>
      <Header />
      <main id="tartalom" className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden bg-navy-900 text-white">
          <svg
            viewBox="0 0 64 64"
            className="p360-spin pointer-events-none absolute -right-40 -top-40 h-[640px] w-[640px] opacity-[0.07]"
            aria-hidden
          >
            <g fill="none" stroke="#fff" strokeWidth="1.2" strokeLinecap="round">
              <path d="M36.99 8.53 A24 24 0 0 1 54.83 39.42" />
              <path d="M49.83 48.06 A24 24 0 0 1 14.17 48.06" />
              <path d="M9.17 39.42 A24 24 0 0 1 27.01 8.53" />
            </g>
          </svg>
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-14 md:grid-cols-[1.15fr_1fr] md:pb-28 md:pt-20">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-navy-100 ring-1 ring-white/15">
                <span className="h-1.5 w-1.5 rounded-full bg-coral-500" /> Magyar és uniós politika 16–25 éveseknek
              </p>
              <h1 className="mt-6 text-4xl font-bold leading-[1.05] sm:text-5xl lg:text-6xl">
                Nem mondjuk meg, kire szavazz.
                <span className="mt-2 block text-coral-500">Megmutatjuk, miről szól.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-navy-100">
                A Politika360 röviden, vizuálisan és minden oldalról elmagyarázza, mi történik, és ez téged hogyan
                érint. Forrással, pártatlanul.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="#varolista" className="rounded-full bg-coral-500 px-6 py-3 font-semibold text-navy-900 transition hover:bg-coral-600">
                  Feliratkozom a várólistára
                </Link>
                <Link href="#probald-ki" className="rounded-full px-6 py-3 font-semibold text-white ring-1 ring-white/30 transition hover:bg-white/10">
                  Kipróbálok egy kártyát
                </Link>
              </div>
            </div>
            <div className="relative">
              <PhoneMockup front={hero} back={others} />
              <img
                src={asset("/mascot/wave.webp")}
                alt="Pötty, a Politika360 kabalája integet"
                width={512}
                height={512}
                className="p360-float absolute -bottom-8 -left-4 w-40 drop-shadow-xl sm:-left-10 sm:w-52 lg:-left-20 lg:w-60"
              />
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="hogyan" className="mx-auto max-w-6xl px-5 py-20 md:py-28">
          <h2 className="text-3xl font-bold sm:text-4xl">Hogyan működik?</h2>
          <p className="mt-3 max-w-2xl text-lg text-muted">Három lépés, napi pár perc.</p>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-[22px] bg-navy-50 p-6 ring-1 ring-navy-100">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-navy-900 font-display font-bold text-white">
                    {i + 1}
                  </span>
                  <s.icon className="h-5 w-5 text-coral-600" aria-hidden />
                </div>
                <h3 className="mt-4 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-navy-700">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Try it */}
        <section id="probald-ki" className="bg-navy-50 py-20 md:py-28">
          <div className="mx-auto max-w-4xl px-5">
            <div className="flex items-end justify-between gap-6">
              <div>
                <h2 className="text-3xl font-bold sm:text-4xl">Próbáld ki egy kártyán</h2>
                <p className="mt-3 max-w-2xl text-lg text-muted">
                  Váltogasd a hosszt, nézd meg, miért érint, és válaszolj egy kérdésre. Ez egy valódi kártya az appból.
                </p>
              </div>
              <img src={asset("/mascot/think.webp")} alt="" width={512} height={512} className="hidden w-28 sm:block" />
            </div>
            <div className="mt-10">
              <SampleCard topic={sample} />
            </div>
            <p className="mt-6 text-center text-sm text-muted">
              Még {topics.length - 1} téma vár az appban, az Országgyűléstől az uniós költségvetésig.
            </p>
          </div>
        </section>

        {/* Features */}
        <section id="funkciok" className="mx-auto max-w-6xl px-5 py-20 md:py-28">
          <h2 className="text-3xl font-bold sm:text-4xl">Mit tud az app?</h2>
          <p className="mt-3 max-w-2xl text-lg text-muted">Nem csak hírt ad: megtanít eligazodni a politikában.</p>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <li key={f.title} className="rounded-[22px] p-5 ring-1 ring-navy-100 transition hover:shadow-[var(--shadow-card)]">
                <f.icon className="h-6 w-6 text-navy-700" aria-hidden />
                <h3 className="mt-4 font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-navy-700">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Neutrality + methodology */}
        <section id="modszertan" className="bg-navy-900 py-20 text-white md:py-28">
          <div className="mx-auto max-w-6xl px-5">
            <p className="text-sm font-semibold uppercase tracking-widest text-coral-500">Semlegességi ígéret</p>
            <h2 className="mt-3 max-w-3xl text-3xl font-bold sm:text-4xl">
              Egy politikai appnak a bizalom a legfontosabb. Ezért így dolgozunk:
            </h2>
            <ul className="mt-12 grid gap-x-10 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
              {principles.map((p) => (
                <li key={p.title}>
                  <p.icon className="h-6 w-6 text-coral-500" aria-hidden />
                  <h3 className="mt-3 text-lg font-semibold">{p.title}</h3>
                  <p className="mt-2 leading-relaxed text-navy-300">{p.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Pricing */}
        <section id="csomagok" className="mx-auto max-w-6xl px-5 py-20 md:py-28">
          <h2 className="text-3xl font-bold sm:text-4xl">Csomagok</h2>
          <p className="mt-3 max-w-2xl text-lg text-muted">
            Az információ soha nincs fizetőfal mögött. A Prémium kényelmet ad, nem több tudást. Reklám nincs, pártpénz nincs.
          </p>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            <Plan
              name="Ingyenes"
              price="0 Ft"
              items={["Minden témakártya, mindhárom hosszban", "Nézőpontok és „Miért érint ez téged?”", "Napi kvíz streakkel", "EU-térkép", "Napi 3 AI-kérdés, 10 mentett téma"]}
            />
            <Plan
              name="Prémium"
              price="1 490 Ft"
              period="/hó"
              highlight
              items={["Minden, ami az ingyenesben", "Korlátlan AI-kérdés, forrással", "Korlátlan mentés", "Heti „Mit hagytál ki?” összefoglaló", "Kvízstatisztika, kabala-kiegészítők"]}
            />
            <Plan
              name="Iskoláknak"
              price="29 900 Ft"
              period="/osztály/tanév"
              items={["Max. 35 diák + 1 tanár, a diákoknak prémium", "Tanári felület: témák kiosztása órára", "Anonim, osztályszintű kvíz-összesítő", "Egész iskolának: 149 000 Ft/tanév"]}
              cta={{ href: "/iskolaknak/", label: "Részletek iskoláknak" }}
            />
          </div>
        </section>

        {/* FAQ */}
        <section id="gyik" className="bg-navy-50 py-20 md:py-28">
          <div className="mx-auto max-w-3xl px-5">
            <h2 className="text-3xl font-bold sm:text-4xl">Gyakori kérdések</h2>
            <div className="mt-8 divide-y divide-navy-100 rounded-[22px] bg-white ring-1 ring-navy-100">
              {faq.map((f) => (
                <details key={f.q} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                    {f.q}
                    <span aria-hidden className="text-xl text-coral-600 transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 leading-relaxed text-navy-700">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Waitlist */}
        <section id="varolista" className="relative overflow-hidden bg-navy-900 py-20 text-white md:py-28">
          <div className="mx-auto grid max-w-5xl items-center gap-10 px-5 md:grid-cols-[1fr_220px]">
            <div>
              <h2 className="text-3xl font-bold sm:text-4xl">Légy az elsők között</h2>
              <p className="mt-3 max-w-xl text-lg text-navy-100">Iratkozz fel, és szólunk, amikor indul az app.</p>
              <div className="mt-8 max-w-xl">
                <Waitlist />
              </div>
            </div>
            <img src={asset("/mascot/cheer.webp")} alt="" width={512} height={512} className="mx-auto hidden w-52 md:block" />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

function Plan({
  name,
  price,
  period,
  items,
  highlight,
  cta,
}: {
  name: string;
  price: string;
  period?: string;
  items: string[];
  highlight?: boolean;
  cta?: { href: string; label: string };
}) {
  return (
    <div
      className={`flex flex-col rounded-[22px] p-6 ${
        highlight ? "bg-navy-900 text-white ring-2 ring-coral-500" : "bg-white ring-1 ring-navy-100"
      }`}
    >
      <h3 className="text-lg font-semibold">{name}</h3>
      <p className="mt-3">
        <span className="font-display text-4xl font-bold">{price}</span>
        {period && <span className={highlight ? "text-navy-300" : "text-muted"}>{period}</span>}
      </p>
      <ul className={`mt-5 space-y-2.5 text-sm ${highlight ? "text-navy-100" : "text-navy-700"}`}>
        {items.map((i) => (
          <li key={i} className="flex gap-2">
            <BadgeCheck className={`h-4 w-4 shrink-0 ${highlight ? "text-coral-500" : "text-navy-500"}`} aria-hidden /> {i}
          </li>
        ))}
      </ul>
      <Link
        href={cta?.href ?? "#varolista"}
        className={`mt-auto pt-6 text-center`}
      >
        <span
          className={`block rounded-full px-5 py-2.5 font-semibold transition ${
            highlight ? "bg-coral-500 text-navy-900 hover:bg-coral-600" : "text-navy-900 ring-1 ring-navy-300 hover:bg-navy-50"
          }`}
        >
          {cta?.label ?? "Várólista"}
        </span>
      </Link>
    </div>
  );
}
