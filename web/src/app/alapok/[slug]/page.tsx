import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Joey3D } from "@/components/Joey3D";
import { ReportError } from "@/components/ReportError";
import { Quiz } from "@/components/alapok/Quiz";
import { TopicIcon } from "@/components/alapok/TopicIcon";
import { TopicText, headingId, headingsOf } from "@/components/alapok/TopicText";
import { getTopic, getTopicIndex, topicGroup } from "@/lib/topics";

// One static page per topic card in content/topics/.
export const dynamicParams = false;

export function generateStaticParams() {
  return getTopicIndex().map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = getTopic(slug);
  const title = `${t.title} – Alapok | Politika360`;
  return { title, description: t.summary30s, openGraph: { title, description: t.summary30s, type: "article" } };
}

const H = "font-head text-[13px] font-bold uppercase tracking-[0.1em]";
const dayFmt = new Intl.DateTimeFormat("hu-HU", { year: "numeric", month: "long", day: "numeric", timeZone: "Europe/Budapest" });
const day = (iso: string) => dayFmt.format(new Date(`${iso}T12:00:00Z`));

export default async function TopicRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = getTopic(slug);
  const group = topicGroup(slug);
  const words = [t.summary2min, t.summaryDetailed].join(" ").split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 200));
  const perspectives = t.perspectives ?? [];
  const quiz = t.quiz ?? [];
  const toc = [
    { h: "Két percben", href: "ket-percben", sub: false },
    { h: "Részletesen", href: "reszletesen", sub: false },
    ...headingsOf(t.summaryDetailed).map((h) => ({ h, href: headingId(h), sub: true })),
    ...(perspectives.length ? [{ h: "Nézőpontok", href: "nezopontok", sub: false }] : []),
    ...(quiz.length ? [{ h: "Kvíz", href: "kviz", sub: false }] : []),
    { h: "Források", href: "forrasok", sub: false },
  ];
  const others = getTopicIndex().filter((o) => o.slug !== slug && topicGroup(o.slug) === group);

  return (
    <>
      <Header />
      <main className="flex-1">
        <div className="mx-auto grid max-w-[1240px] gap-x-14 px-5 pt-10 lg:grid-cols-[minmax(0,1fr)_380px]">
          <article data-topic={slug} className="min-w-0 pb-14 pt-2">
            <Link href="/alapok/" className="inline-flex items-center gap-1.5 font-head text-[14px] font-semibold underline underline-offset-[3px] hover:bg-marker">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Vissza az Alapokhoz
            </Link>
            <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 font-head text-[13px] text-ink-soft">
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <TopicIcon name={t.icon} className="h-4 w-4" /> Alapok · {group}
              </span>
              <span aria-hidden>/</span>
              <span>
                frissítve: <time dateTime={t.updated}>{day(t.updated)}</time>
              </span>
              <span aria-hidden>/</span>
              <span>{minutes} perc olvasás</span>
            </p>
            <h1 className="mt-2 max-w-[28ch] font-head text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-[44px]">{t.title}</h1>
            <p className="mt-5 max-w-[60ch] font-text text-[21px] leading-[1.45]" data-summary30s>
              {t.summary30s}
            </p>

            <div className="mt-6 flex max-w-[64ch] items-center gap-3 rounded-2xl bg-mist/50 p-3 pr-5">
              <Joey3D state="happy" fallbackSize={60} className="h-[72px] w-[72px] shrink-0" label="Joey, a Politika360 kabalája" />
              <p className="font-text text-[16px] leading-snug">
                Fél perc alatt megvan a lényeg. Ha maradsz, két percben és részletesen is elmondom, a végén pedig egy rövid
                kvízzel ellenőrizheted magad.
              </p>
            </div>

            <section aria-labelledby="neked" className="mt-8 max-w-[64ch] rounded-xl border-[1.5px] border-ink p-4">
              <h2 id="neked" className="font-head text-[14px] font-bold">
                Miért számít neked?
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 font-text text-[17px] leading-snug marker:text-ink-soft">
                {t.whyItMattersToYou.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </section>

            <nav aria-label="Tartalom" className="mt-8 max-w-[64ch] border-l-2 border-ink pl-4">
              <p className={H}>Tartalom</p>
              <ol className="mt-2 space-y-1 font-head text-[15px]">
                {toc.map(({ h, href, sub }) => (
                  <li key={href} className={sub ? "pl-4" : ""}>
                    <a href={`#${href}`} className="underline decoration-ink/30 underline-offset-[3px] hover:bg-marker hover:decoration-ink">
                      {h}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <h2 id="ket-percben" className="mt-10 max-w-[64ch] scroll-mt-20 font-head text-[26px] font-extrabold tracking-[-0.02em]">
              Két percben
            </h2>
            <div className="mt-4 max-w-[64ch] space-y-4 font-text text-[19px] leading-[1.62]">
              {t.summary2min.split(/\n\n+/).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>

            <h2 id="reszletesen" className="mt-12 max-w-[64ch] scroll-mt-20 border-t-2 border-ink pt-6 font-head text-[26px] font-extrabold tracking-[-0.02em]">
              Részletesen
            </h2>
            <div className="mt-2 max-w-[64ch]">
              <TopicText md={t.summaryDetailed} />
            </div>

            {perspectives.length > 0 && (
              <section aria-labelledby="nezopontok" data-perspectives className="mt-12 border-t-2 border-ink pt-6">
                <h2 id="nezopontok" className="scroll-mt-20 font-head text-[26px] font-extrabold tracking-[-0.02em]">
                  Nézőpontok
                </h2>
                <p className="mt-1 max-w-[64ch] font-text text-[17px] leading-snug text-ink-soft">
                  Erről többféleképpen gondolkodnak. A nézőpontok egyforma terjedelemben, egymás mellett szerepelnek; egyiket
                  sem ajánljuk.
                </p>
                <ul className={`mt-5 grid gap-4 ${perspectives.length > 1 ? "md:grid-cols-2" : "max-w-[64ch]"} ${perspectives.length > 2 ? "xl:grid-cols-3" : ""}`}>
                  {perspectives.map((p) => (
                    <li key={p.label} className="rounded-xl border-[1.5px] border-ink p-4">
                      <p className="font-head text-[16px] font-extrabold leading-snug">{p.label}</p>
                      <p className="mt-2 font-text text-[17px] leading-[1.5]">{p.summary}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {quiz.length > 0 && (
              <section aria-labelledby="kviz" className="mt-12 max-w-[64ch] border-t-2 border-ink pt-6">
                <h2 id="kviz" className="scroll-mt-20 font-head text-[26px] font-extrabold tracking-[-0.02em]">
                  Kvíz
                </h2>
                <p className="mb-5 mt-1 font-text text-[17px] text-ink-soft">{quiz.length} kérdés a fentiekből.</p>
                <Quiz questions={quiz} id={slug} />
              </section>
            )}

            <section aria-labelledby="forrasok" className="mt-12 max-w-[64ch] border-t-2 border-ink pt-5">
              <h2 id="forrasok" className={`${H} scroll-mt-20`}>
                Források
              </h2>
              <ul className="mt-3 space-y-2.5" data-sources>
                {t.sources.map((s) => (
                  <li key={s.url} className="font-text text-[17px] leading-snug">
                    <span className="font-head text-[14px] font-bold">{s.publisher}</span>
                    <span className="font-head text-[13px] text-ink-soft"> · megnyitva: {day(s.accessed)}</span>
                    <br />
                    <a href={s.url} target="_blank" rel="noopener" className="inline-flex items-start gap-1 underline underline-offset-[3px] hover:bg-marker">
                      <span>{s.title}</span>
                      <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            </section>

            <footer className="mt-8 max-w-[64ch] space-y-3 border-t border-ink/15 pt-4 font-head text-[13px] text-ink-soft">
              <p className="text-[12.5px] leading-snug">
                Ezt a témát mi írtuk a fenti hivatalos forrásokból, és kézzel ellenőriztük ({day(t.updated)}).{" "}
                <Link href="/hogyan-dolgozunk/" className="underline underline-offset-2 hover:text-ink">
                  Hogyan dolgozunk?
                </Link>
              </p>
              <ReportError what={`Alapok: ${t.title}`} path={`/alapok/${slug}/`} />
            </footer>
          </article>

          {/* Desktop: the key terms beside the text, like the explanation note on story pages. Mobile: after it. */}
          <aside aria-label="Fogalmak" className="pb-14 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto lg:pt-2">
            <div className="note-paper px-6 py-6">
              <h2 className={H}>Fogalmak</h2>
              <dl className="mt-3 space-y-3">
                {t.keyTerms.map((k) => (
                  <div key={k.term}>
                    <dt className="font-head text-[16px] font-bold">
                      <span className="marker-static">{k.term}</span>
                    </dt>
                    <dd className="mt-1 font-text text-[16px] leading-[1.5]">{k.definition}</dd>
                  </div>
                ))}
              </dl>
              {others.length > 0 && (
                <>
                  <h2 className={`${H} mt-7`}>További alapok</h2>
                  <ul className="mt-2 space-y-1.5 font-head text-[14px]">
                    {others.map((o) => (
                      <li key={o.slug}>
                        <Link href={`/alapok/${o.slug}/`} className="underline decoration-ink/30 underline-offset-[3px] hover:bg-marker hover:decoration-ink">
                          {o.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {group === "EU" && (
                <p className="mt-5 font-head text-[14px]">
                  <Link href="/eu/" className="font-bold underline underline-offset-[3px] hover:bg-marker">
                    EU-térkép: a 27 tagállam adatai
                  </Link>
                </p>
              )}
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </>
  );
}
