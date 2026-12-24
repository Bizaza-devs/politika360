import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { Hero } from "@/components/shell/Hero";
import { Footer } from "@/components/Footer";
import { PersonTimeline, type PeriodStory, type TimelinePeriod } from "@/components/PersonTimeline";
import { getFeed } from "@/lib/news";
import { getPeopleIndex, getPerson, storiesAbout, storiesInPeriod, type ArchivedStory } from "@/lib/politicians";
import { huDate } from "@/lib/people";
import { writeUp } from "@/lib/types";

export const dynamicParams = false;

export function generateStaticParams() {
  const slugs = (getPeopleIndex()?.people ?? []).map((p) => ({ slug: p.slug }));
  return slugs.length ? slugs : [{ slug: "_" }];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const entry = getPeopleIndex()?.people.find((p) => p.slug === slug);
  if (!entry) return {};
  const title = `${entry.name} – Politikusok – Politika360`;
  const description = `${entry.name} (${entry.role}) életútja időrendben, forrásokkal, és a róla szóló híreink.`;
  return { title, description, openGraph: { title, description, type: "profile" } };
}

const dayFmt = new Intl.DateTimeFormat("hu-HU", { year: "numeric", month: "long", day: "numeric", timeZone: "Europe/Budapest" });

export default async function PersonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const entry = getPeopleIndex()?.people.find((p) => p.slug === slug);
  const person = getPerson(slug);
  if (!entry || !person) notFound();

  const outlets = getFeed()?.outlets ?? [];
  const outletName = (id: string) => (outlets.find((o) => o.id === id)?.name ?? id).replace(/­/g, "");
  const toLink = (s: ArchivedStory): PeriodStory => {
    const ai = writeUp(s);
    const names = [...new Set(s.reports.map((r) => outletName(r.outlet)))];
    return {
      id: s.id,
      title: ai?.headline ?? s.title,
      date: dayFmt.format(new Date(s.firstSeen ?? s.latest)),
      href: ai ? `/hir/${s.id}/` : s.reports[0].url,
      external: !ai,
      outlets: ai ? "" : names.slice(0, 3).join(", ") + (names.length > 3 ? ` és még ${names.length - 3}` : ""),
    };
  };
  // Written-out stories first (they open here), then headline clusters; at most four per period.
  const pick = (list: ArchivedStory[], n: number) => [...list.filter((s) => writeUp(s)), ...list.filter((s) => !writeUp(s))].slice(0, n).map(toLink);
  // Year ranges touch ("2024–2026", then "2026 óta"), so a story goes only to the latest period that covers it.
  const owner = new Map<string, number>();
  person.timeline.forEach((p, i) => storiesInPeriod(slug, p).forEach((s) => owner.set(s.id, i)));
  const periods: TimelinePeriod[] = person.timeline.map((p, i) => ({
    ...p,
    stories: pick(storiesInPeriod(slug, p).filter((s) => owner.get(s.id) === i), 4),
  }));
  const recent = storiesAbout(slug).slice(0, 10).map(toLink);

  const f = person.facts;
  const parties = entry.parties ?? f?.parties ?? [];
  const currentParties = entry.showParties === false ? [] : parties.filter((p) => !p.until && (p.since || parties.length === 1));
  const current = (f?.positions ?? []).filter((p) => !p.until);
  const earlier = person.timeline.length ? [] : (f?.positions ?? []).filter((p) => p.until).slice(0, 6);
  const fact = "grid grid-cols-[120px_minmax(0,1fr)] gap-3 border-t border-line py-2";

  return (
    <>
      <Header hero />
      <main className="flex-1">
        <Hero width="max-w-[1080px]">
          <Link href="/politikusok/" className="font-head text-[14px] font-semibold underline underline-offset-[3px] hover:text-sky">
            Összes politikus
          </Link>

          <header className="mt-6 grid gap-6 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-10">
            {person.photo ? (
              <figure className="w-[150px] sm:w-[180px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={person.photo.src}
                  alt={`${person.name} portréja`}
                  width={person.photo.width ?? 180}
                  height={person.photo.height ?? 220}
                  className="aspect-[4/5] w-full rounded-xl border border-line bg-surface object-cover object-top"
                />
                <figcaption className="mt-1.5 font-head text-[11px] leading-snug text-ink-soft">
                  Fotó:{" "}
                  <a href={person.photo.page} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
                    {person.photo.author}
                  </a>
                  ,{" "}
                  {person.photo.licenceUrl ? (
                    <a href={person.photo.licenceUrl} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
                      {person.photo.licence}
                    </a>
                  ) : (
                    person.photo.licence
                  )}
                  , Wikimedia Commons
                </figcaption>
              </figure>
            ) : (
              <span aria-hidden="true" className="grid size-[120px] place-items-center rounded-full border border-line bg-mist font-head text-[40px] font-extrabold">
                {person.name
                  .split(" ")
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join("")}
              </span>
            )}
            <div>
              <p className="font-head text-[13px] font-bold text-ink-soft">{entry.group}</p>
              <h1 className="mt-1 font-head text-[40px] font-extrabold leading-[1.05] tracking-[-0.035em] sm:text-[52px]">{person.name}</h1>
              <p className="mt-2 font-text text-[21px] leading-[1.4]">{entry.role}</p>
              {f && (
                <dl className="mt-5 max-w-[560px] font-head text-[15px] leading-snug">
                  {(f.born || f.birthPlace) && (
                    <div className={fact}>
                      <dt className="font-bold">Született</dt>
                      <dd>{[f.birthPlace, huDate(f.born)].filter(Boolean).join(", ")}</dd>
                    </div>
                  )}
                  {currentParties.length > 0 && (
                    <div className={fact}>
                      <dt className="font-bold">Párt</dt>
                      <dd>{currentParties.map((p) => p.name + (p.since ? ` (${huDate(p.since).slice(0, 4)} óta)` : "")).join(", ")}</dd>
                    </div>
                  )}
                  {current.length > 0 && (
                    <div className={fact}>
                      <dt className="font-bold">Tisztség</dt>
                      <dd>
                        {current.map((p, k) => (
                          <span key={k} className="block">
                            {p.title}
                            {p.since ? `, ${huDate(p.since)} óta` : ""}
                          </span>
                        ))}
                      </dd>
                    </div>
                  )}
                  {earlier.length > 0 && (
                    <div className={fact}>
                      <dt className="font-bold">Korábban</dt>
                      <dd>
                        {earlier.map((p, k) => (
                          <span key={k} className="block">
                            {p.title}
                            {p.since || p.until ? ` (${[huDate(p.since).slice(0, 4), huDate(p.until).slice(0, 4)].join("–")})` : ""}
                          </span>
                        ))}
                      </dd>
                    </div>
                  )}
                  <p className="border-t border-line pt-2 text-[12.5px] text-ink-soft">
                    Adatok:{" "}
                    <a href={f.source.url} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
                      {f.source.publisher}
                    </a>
                    , frissítve {huDate(f.verifiedAt)}
                    {person.wikipedia && (
                      <>
                        {" · "}
                        <a href={person.wikipedia} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
                          Wikipédia-szócikk
                        </a>
                      </>
                    )}
                  </p>
                </dl>
              )}
            </div>
          </header>
        </Hero>
        <article className="mx-auto max-w-[1080px] px-5 pb-20">

          {periods.length > 0 && (
            <section aria-labelledby="eletut" className="mt-14">
              <h2 id="eletut" className="border-b border-line pb-2 font-head text-[26px] font-extrabold tracking-[-0.02em]">
                Életút
              </h2>
              <p className="mt-3 max-w-[64ch] font-head text-[14px] leading-snug text-ink-soft">
                Saját szavainkkal, a megjelölt forrásokból. Ami egy szakaszról csak gyengén volt alátámasztva, azt kihagytuk.
              </p>
              <PersonTimeline periods={periods} />
            </section>
          )}

          {recent.length > 0 && (
            <section aria-labelledby="cikkek-rola" className="mt-14">
              <h2 id="cikkek-rola" className="border-b border-line pb-2 font-head text-[26px] font-extrabold tracking-[-0.02em]">
                Legutóbbi cikkek róla
              </h2>
              <ul className="mt-4 divide-y divide-line">
                {recent.map((s) => (
                  <li key={s.id} className="py-3 font-head">
                    {s.external ? (
                      <a href={s.href} target="_blank" rel="noopener" className="text-[17px] font-bold leading-snug hover:underline">
                        {s.title}
                      </a>
                    ) : (
                      <Link href={s.href} className="text-[17px] font-bold leading-snug hover:underline">
                        {s.title}
                      </Link>
                    )}
                    <p className="mt-0.5 text-[13px] text-ink-soft">
                      {s.date}
                      {s.external ? ` · ${s.outlets}` : " · kiírt hír, forrásokkal"}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>
      </main>
      <Footer />
    </>
  );
}
