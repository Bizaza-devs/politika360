import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Map } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Joey } from "@/components/Joey";
import { TopicIcon } from "@/components/alapok/TopicIcon";
import { getTopic, getTopicCards } from "@/lib/topics";
import type { TopicGroup } from "@/lib/topicLinks";

export const metadata: Metadata = {
  title: "Alapok – így működik az állam és az EU | Politika360",
  description: "12 rövid téma arról, hogyan működik Magyarország és az Európai Unió: Országgyűlés, választás, EU-intézmények, uniós pénzek. Hivatalos forrásokkal.",
};

const GROUPS: { group: TopicGroup; title: string; intro: string }[] = [
  { group: "Magyarország", title: "Magyarország", intro: "Ki hozza a törvényeket, ki választ kit, és mi dől el helyben." },
  { group: "EU", title: "Európai Unió", intro: "Melyik uniós intézmény mit csinál, honnan van a pénz, és mit jelent ez neked." },
];

export default function Basics() {
  const cards = getTopicCards();
  const sourceCount = cards.reduce((n, c) => n + getTopic(c.slug).sources.length, 0);
  return (
    <>
      <Header />
      <main className="flex-1">
        <section className="mx-auto max-w-[1240px] px-5 pb-10 pt-12">
          <p className="font-head text-[13px] font-bold uppercase tracking-[0.1em] text-ink-soft">Alapok</p>
          <h1 className="mt-2 max-w-[20ch] font-head text-[40px] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-[56px]">
            Hogyan működik az állam és az EU?
          </h1>
          <p className="mt-5 max-w-[58ch] font-text text-[21px] leading-[1.5]">
            {cards.length} rövid téma a hírek hátteréhez. Mindegyik 30 másodperc alatt elolvasható, és ha többet akarsz,
            részletesen is elmagyarázza. Minden állítás mögött hivatalos forrás van ({sourceCount} forrás összesen).
          </p>
          <div className="mt-6 flex max-w-[64ch] items-center gap-3 rounded-2xl bg-mist/50 p-3 pr-5">
            <Joey state="curious" size={64} className="shrink-0" />
            <p className="font-text text-[16px] leading-snug">
              Ha egy hírben ezekről van szó, a magyarázat mellett megjelenik a link ide. Így mindig vissza tudsz lapozni az
              alapokhoz.
            </p>
          </div>
        </section>

        {GROUPS.map(({ group, title, intro }) => {
          const list = cards.filter((c) => c.group === group);
          const id = group === "EU" ? "eu" : "magyarorszag";
          return (
            <section key={group} aria-labelledby={id} className="border-t-2 border-ink" data-topic-group={group}>
              <div className="mx-auto max-w-[1240px] px-5 py-10">
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                  <div>
                    <h2 id={id} className="font-head text-[30px] font-extrabold tracking-[-0.025em]">
                      {title}
                    </h2>
                    <p className="mt-1 font-text text-[17px] text-ink-soft">{intro}</p>
                  </div>
                  {group === "EU" && (
                    <Link href="/eu/" className="inline-flex items-center gap-1.5 font-head text-[14px] font-bold underline underline-offset-[4px] hover:bg-marker">
                      <Map className="h-4 w-4" aria-hidden /> A 27 tagállam a térképen
                    </Link>
                  )}
                </div>
                <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((c) => (
                    <li key={c.slug}>
                      <Link
                        href={`/alapok/${c.slug}/`}
                        data-topic-card={c.slug}
                        className="group flex h-full flex-col rounded-xl border-[1.5px] border-ink p-5 transition-shadow hover:shadow-[4px_4px_0_var(--color-ink)]"
                      >
                        <TopicIcon name={c.icon} className="h-6 w-6" />
                        <h3 className="mt-3 font-head text-[19px] font-bold leading-snug tracking-[-0.01em] group-hover:underline">{c.title}</h3>
                        <p className="mt-2 line-clamp-4 flex-1 font-text text-[16px] leading-snug text-ink-soft">{c.summary30s}</p>
                        <span className="mt-4 inline-flex items-center gap-1 font-head text-[13.5px] font-bold">
                          Elolvasom <ArrowRight className="h-4 w-4" aria-hidden />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })}
      </main>
      <Footer />
    </>
  );
}
